// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/VouchedCredential.sol";

contract DeployVouchedCredential is Script {
    function run() external {
        address initialOwner = vm.envAddress("BACKEND_WALLET_ADDRESS");

        // Private key is passed via --private-key CLI flag; just start broadcast
        vm.startBroadcast();

        VouchedCredential vouched = new VouchedCredential(initialOwner);

        vm.stopBroadcast();

        console.log("VouchedCredential deployed at:", address(vouched));
        console.log("Owner:", vouched.owner());
    }
}
