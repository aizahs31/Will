// SPDX-License-Identifier: MIT
pragma solidity ^0.8.31;

import {HederaScheduleService} from "@hiero-ledger/hiero-contracts/schedule-service/HederaScheduleService.sol";
import {HederaResponseCodes} from "@hiero-ledger/hiero-contracts/common/HederaResponseCodes.sol";

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
    function transfer(address, uint256) external returns (bool);
}

// HIP-719: calling associate() on an HTS token associates msg.sender with it.
interface IHRC719 {
    function associate() external returns (uint256);
}

// SaucerSwap V1 is a Uniswap V2 fork; "ETH" means HBAR.
interface IRouter {
    function getAmountsOut(uint256 amountIn, address[] calldata path) external view returns (uint256[] memory);
    function swapExactETHForTokens(uint256 amountOutMin, address[] calldata path, address to, uint256 deadline)
        external
        payable
        returns (uint256[] memory);
    function swapExactTokensForETH(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external returns (uint256[] memory);
}

/// @title WillVault
/// @notice Agent-managed HBAR/safe-token vault. If the agent stops heartbeating, a Hedera
/// scheduled call (HIP-1215) fires executeWill(), which unwinds to the safe token and pays the beneficiary.
contract WillVault is HederaScheduleService {
    uint256 internal constant BPS = 10_000;
    uint256 internal constant SCHEDULE_GAS = 2_000_000;
    uint256 internal constant HBAR_RESERVE = 5e8; // 5 HBAR in tinybars, kept to pay scheduled execution
    uint256 internal constant GRACE = 5; // seconds; block.timestamp can trail consensus time

    address public immutable owner;
    IRouter public immutable router;
    address public immutable whbar;
    address public immutable safeToken;

    address public agent;
    address public beneficiary;
    uint256 public ttl;
    uint256 public maxTradeBps = 3_000; // max 30% of the input-side balance per trade
    uint256 public maxSlippageBps = 200; // 2%
    uint256 public maxTradesPerDay = 48;

    bool public dead;
    uint256 public deadline;
    uint256 public lastHeartbeat;
    address public schedule;
    uint256 public tradeDay;
    uint256 public tradesToday;

    event Heartbeat(uint256 deadline, address schedule);
    event Rebalanced(bool hbarToSafe, uint256 amountIn, uint256 amountOut);
    event WillExecuted(uint256 safeSent, uint256 hbarSent, bool swapped);
    event Revived(uint256 deadline);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    modifier onlyAgent() {
        require(msg.sender == agent, "not agent");
        _;
    }

    modifier alive() {
        require(!dead, "dead");
        _;
    }

    constructor(address _agent, address _beneficiary, address _router, address _whbar, address _safe, uint256 _ttl)
        payable
    {
        owner = msg.sender;
        agent = _agent;
        beneficiary = _beneficiary;
        router = IRouter(_router);
        whbar = _whbar;
        safeToken = _safe;
        ttl = _ttl;
    }

    receive() external payable {}

    /// @notice Owner calls this once after deploy so the vault can hold the safe token.
    function associate() external onlyOwner {
        require(IHRC719(safeToken).associate() == uint256(int256(HederaResponseCodes.SUCCESS)), "associate failed");
    }

    function rebalance(bool hbarToSafe, uint256 amountIn, uint256 minOut) external onlyAgent alive {
        uint256 today = block.timestamp / 1 days;
        if (today != tradeDay) {
            tradeDay = today;
            tradesToday = 0;
        }
        require(++tradesToday <= maxTradesPerDay, "daily limit");

        address[] memory path = new address[](2);
        uint256 cap;
        if (hbarToSafe) {
            (path[0], path[1]) = (whbar, safeToken);
            uint256 bal = address(this).balance;
            cap = bal > HBAR_RESERVE ? (bal - HBAR_RESERVE) * maxTradeBps / BPS : 0;
        } else {
            (path[0], path[1]) = (safeToken, whbar);
            cap = IERC20(safeToken).balanceOf(address(this)) * maxTradeBps / BPS;
        }
        require(amountIn > 0 && amountIn <= cap, "over cap");
        // shortcut: spot quote from the same pool, fine on testnet; use a TWAP/oracle before mainnet
        uint256 quote = router.getAmountsOut(amountIn, path)[1];
        require(minOut >= quote * (BPS - maxSlippageBps) / BPS, "slippage");

        uint256[] memory out;
        if (hbarToSafe) {
            out = router.swapExactETHForTokens{value: amountIn}(minOut, path, address(this), block.timestamp + 300);
        } else {
            IERC20(safeToken).approve(address(router), amountIn);
            out = router.swapExactTokensForETH(amountIn, minOut, path, address(this), block.timestamp + 300);
        }
        emit Rebalanced(hbarToSafe, amountIn, out[1]);
    }

    function heartbeat() external onlyAgent alive {
        _reschedule();
    }

    function _reschedule() internal {
        // Deletion may fail if the old schedule is already gone. Harmless: an old schedule
        // that fires early reverts on the deadline check in executeWill.
        if (schedule != address(0)) deleteSchedule(schedule);
        uint256 target = block.timestamp + ttl;
        for (uint256 i; i < 10 && !hasScheduleCapacity(target, SCHEDULE_GAS); i++) {
            target++;
        }
        (int64 rc, address s) =
            scheduleCall(address(this), target, SCHEDULE_GAS, 0, abi.encodeWithSelector(this.executeWill.selector));
        require(rc == HederaResponseCodes.SUCCESS, "schedule failed");
        schedule = s;
        deadline = target;
        lastHeartbeat = block.timestamp;
        emit Heartbeat(target, s);
    }

    /// @notice Anyone may call after the deadline; normally the Hedera schedule calls it (no keeper).
    function executeWill() external alive {
        require(deadline != 0 && block.timestamp + GRACE >= deadline, "still alive");
        dead = true;

        bool swapped;
        uint256 bal = address(this).balance;
        if (bal > HBAR_RESERVE) {
            uint256 amountIn = bal - HBAR_RESERVE;
            address[] memory path = new address[](2);
            (path[0], path[1]) = (whbar, safeToken);
            try router.getAmountsOut(amountIn, path) returns (uint256[] memory q) {
                try router.swapExactETHForTokens{value: amountIn}(
                    q[1] * (BPS - maxSlippageBps) / BPS, path, address(this), block.timestamp + 300
                ) returns (uint256[] memory) {
                    swapped = true;
                } catch {}
            } catch {}
        }

        uint256 safeBal = IERC20(safeToken).balanceOf(address(this));
        if (safeBal > 0) {
            try IERC20(safeToken).transfer(beneficiary, safeBal) returns (bool ok) {
                if (!ok) safeBal = 0;
            } catch {
                safeBal = 0;
            }
        }
        uint256 hbarLeft = address(this).balance;
        uint256 hbarSent = hbarLeft > HBAR_RESERVE ? hbarLeft - HBAR_RESERVE : 0;
        if (hbarSent > 0) {
            (bool ok,) = payable(beneficiary).call{value: hbarSent}("");
            if (!ok) hbarSent = 0;
        }
        emit WillExecuted(safeBal, hbarSent, swapped);
    }

    // ---- owner controls (the agent can never call these) ----

    function revive() external onlyOwner {
        dead = false;
        _reschedule();
        emit Revived(deadline);
    }

    function setAgent(address a) external onlyOwner {
        agent = a;
    }

    function setBeneficiary(address b) external onlyOwner {
        beneficiary = b;
    }

    function setLimits(uint256 _ttl, uint256 _maxTradeBps, uint256 _maxSlippageBps, uint256 _maxTradesPerDay)
        external
        onlyOwner
    {
        require(_ttl > 0 && _maxTradeBps <= BPS && _maxSlippageBps <= 1_000, "bad limits");
        (ttl, maxTradeBps, maxSlippageBps, maxTradesPerDay) = (_ttl, _maxTradeBps, _maxSlippageBps, _maxTradesPerDay);
    }

    function withdraw() external onlyOwner {
        dead = true;
        if (schedule != address(0)) deleteSchedule(schedule);
        uint256 safeBal = IERC20(safeToken).balanceOf(address(this));
        if (safeBal > 0) IERC20(safeToken).transfer(owner, safeBal);
        (bool ok,) = payable(owner).call{value: address(this).balance}("");
        require(ok, "hbar send failed");
    }
}
