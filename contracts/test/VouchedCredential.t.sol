// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/VouchedCredential.sol";

contract VouchedCredentialTest is Test {
    VouchedCredential public vouched;
    address public owner = address(0xBEEF);
    address public contributor = address(0xCAFE);

    function setUp() public {
        vm.prank(owner);
        vouched = new VouchedCredential(owner);
    }

    function test_owner_is_set() public view {
        assertEq(vouched.owner(), owner);
    }

    function test_issue_credential() public {
        bytes32 evidenceHash = keccak256(abi.encodePacked("https://github.com/pr/123"));

        vm.prank(owner);
        uint256 id = vouched.issueCredential(
            contributor,
            "Monad Protocol",
            "Implemented parallel EVM benchmarks",
            evidenceHash
        );

        assertEq(id, 1);
        assertEq(vouched.totalCredentials(), 1);
    }

    function test_get_credential() public {
        bytes32 evidenceHash = keccak256(abi.encodePacked("https://github.com/pr/123"));

        vm.prank(owner);
        vouched.issueCredential(contributor, "Monad Protocol", "Implemented parallel EVM benchmarks", evidenceHash);

        VouchedCredential.Credential memory cred = vouched.getCredential(1);

        assertEq(cred.id, 1);
        assertEq(cred.contributor, contributor);
        assertEq(cred.project, "Monad Protocol");
        assertEq(cred.description, "Implemented parallel EVM benchmarks");
        assertEq(cred.evidenceHash, evidenceHash);
        assertGt(cred.issuedAt, 0);
    }

    function test_get_contributor_credential_ids() public {
        bytes32 hash1 = keccak256(abi.encodePacked("evidence1"));
        bytes32 hash2 = keccak256(abi.encodePacked("evidence2"));

        vm.startPrank(owner);
        vouched.issueCredential(contributor, "Project A", "Work A", hash1);
        vouched.issueCredential(contributor, "Project B", "Work B", hash2);
        vm.stopPrank();

        uint256[] memory ids = vouched.getContributorCredentialIds(contributor);
        assertEq(ids.length, 2);
        assertEq(ids[0], 1);
        assertEq(ids[1], 2);
    }

    function test_only_owner_can_issue() public {
        vm.prank(contributor);
        vm.expectRevert();
        vouched.issueCredential(
            contributor,
            "Project",
            "Description",
            keccak256(abi.encodePacked("evidence"))
        );
    }

    function test_revert_zero_address_contributor() public {
        vm.prank(owner);
        vm.expectRevert("Vouched: zero address contributor");
        vouched.issueCredential(
            address(0),
            "Project",
            "Description",
            keccak256(abi.encodePacked("evidence"))
        );
    }

    function test_revert_empty_project() public {
        vm.prank(owner);
        vm.expectRevert("Vouched: empty project");
        vouched.issueCredential(contributor, "", "Description", keccak256(abi.encodePacked("evidence")));
    }

    function test_revert_zero_evidence_hash() public {
        vm.prank(owner);
        vm.expectRevert("Vouched: zero evidence hash");
        vouched.issueCredential(contributor, "Project", "Description", bytes32(0));
    }

    function test_credential_not_found() public {
        vm.expectRevert("Vouched: credential not found");
        vouched.getCredential(999);
    }

    function testFuzz_issue_multiple(uint8 count) public {
        vm.assume(count > 0 && count < 20);
        for (uint8 i = 0; i < count; i++) {
            vm.prank(owner);
            vouched.issueCredential(
                contributor,
                "Project",
                "Description",
                keccak256(abi.encodePacked(i))
            );
        }
        assertEq(vouched.totalCredentials(), count);
    }
}
