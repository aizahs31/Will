// SPDX-License-Identifier: MIT
pragma solidity ^0.8.31;

// Local-only stand-ins for Hedera system contracts and SaucerSwap. Used by test/WillVault.ts.

contract MockHSS {
    uint160 public n;
    address public lastDeleted;

    function scheduleCall(address, uint256, uint256, uint64, bytes memory) external returns (int64, address) {
        return (22, address(++n + 0x1000));
    }

    function deleteSchedule(address s) external returns (int64) {
        lastDeleted = s;
        return 22;
    }

    function hasScheduleCapacity(uint256, uint256) external pure returns (bool) {
        return true;
    }
}

contract MockToken {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    mapping(address => bool) public associated;

    function associate() external returns (uint256) {
        associated[msg.sender] = true;
        return 22;
    }

    function mint(address to, uint256 a) external {
        balanceOf[to] += a;
    }

    function approve(address s, uint256 a) external returns (bool) {
        allowance[msg.sender][s] = a;
        return true;
    }

    function transfer(address to, uint256 a) external returns (bool) {
        require(associated[to], "TOKEN_NOT_ASSOCIATED");
        balanceOf[msg.sender] -= a;
        balanceOf[to] += a;
        return true;
    }

    function transferFrom(address f, address to, uint256 a) external returns (bool) {
        allowance[f][msg.sender] -= a;
        balanceOf[f] -= a;
        balanceOf[to] += a;
        return true;
    }
}

// Constant price: 1 native unit -> `price` token units / 1e8 (like 1 HBAR = 1e8 tinybars).
contract MockRouter {
    MockToken public token;
    uint256 public price;

    constructor(MockToken t, uint256 p) payable {
        token = t;
        price = p;
    }

    receive() external payable {}

    function getAmountsOut(uint256 amountIn, address[] calldata path) public view returns (uint256[] memory a) {
        a = new uint256[](2);
        a[0] = amountIn;
        a[1] = path[0] == address(token) ? amountIn * 1e8 / price : amountIn * price / 1e8;
    }

    function swapExactETHForTokens(uint256 minOut, address[] calldata path, address to, uint256)
        external
        payable
        returns (uint256[] memory a)
    {
        a = getAmountsOut(msg.value, path);
        require(a[1] >= minOut, "INSUFFICIENT_OUTPUT");
        token.mint(to, a[1]);
    }

    function swapExactTokensForETH(uint256 amountIn, uint256 minOut, address[] calldata path, address to, uint256)
        external
        returns (uint256[] memory a)
    {
        a = getAmountsOut(amountIn, path);
        require(a[1] >= minOut, "INSUFFICIENT_OUTPUT");
        token.transferFrom(msg.sender, address(this), amountIn);
        (bool ok,) = payable(to).call{value: a[1]}("");
        require(ok, "send failed");
    }
}
