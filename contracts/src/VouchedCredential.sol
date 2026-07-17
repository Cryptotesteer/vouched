// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title VouchedCredential
 * @notice Issues immutable, onchain proof-of-work credentials for Web3 contributors.
 * @dev Only the contract owner (backend wallet) may issue credentials.
 *      Credentials are stored onchain and emitted as indexed events for easy querying.
 *      Gas is charged on the limit on Monad — all storage ops are batched in a single write.
 */
contract VouchedCredential is Ownable {
    // =========================================================================
    // Types
    // =========================================================================

    struct Credential {
        uint256 id;
        address contributor;
        string project;
        string description;
        bytes32 evidenceHash;
        uint256 issuedAt;
    }

    // =========================================================================
    // State
    // =========================================================================

    /// @notice Total credentials issued (also used as next ID counter)
    uint256 private _credentialCount;

    /// @notice Credential storage by ID (1-indexed)
    mapping(uint256 => Credential) private _credentials;

    /// @notice All credential IDs belonging to a contributor address
    mapping(address => uint256[]) private _contributorCredentials;

    // =========================================================================
    // Events
    // =========================================================================

    /**
     * @notice Emitted when a new credential is issued.
     * @param credentialId  Unique sequential ID (1-indexed)
     * @param contributor   Contributor's wallet address
     * @param project       Project name (plain string for readability)
     * @param description   Description of the contribution
     * @param evidenceHash  keccak256 hash of the evidence URL or content
     * @param issuedAt      Block timestamp of issuance
     */
    event CredentialIssued(
        uint256 indexed credentialId,
        address indexed contributor,
        string project,
        string description,
        bytes32 indexed evidenceHash,
        uint256 issuedAt
    );

    // =========================================================================
    // Constructor
    // =========================================================================

    /**
     * @param initialOwner The address that will own this contract (backend wallet).
     */
    constructor(address initialOwner) Ownable(initialOwner) {}

    // =========================================================================
    // Owner functions
    // =========================================================================

    /**
     * @notice Issue a new credential.
     * @dev Callable only by the contract owner (backend wallet).
     *      Monad's gas model charges on gas_limit, not gas used — storage writes
     *      are done in one shot to avoid wasting gas on repeated cold-slot access.
     * @param contributor   Recipient contributor address
     * @param project       Project name string
     * @param description   Description of the work done
     * @param evidenceHash  keccak256 hash of the evidence (URL, IPFS CID, etc.)
     * @return credentialId The sequential ID assigned to the new credential
     */
    function issueCredential(
        address contributor,
        string calldata project,
        string calldata description,
        bytes32 evidenceHash
    ) external onlyOwner returns (uint256 credentialId) {
        require(contributor != address(0), "Vouched: zero address contributor");
        require(bytes(project).length > 0, "Vouched: empty project");
        require(bytes(description).length > 0, "Vouched: empty description");
        require(evidenceHash != bytes32(0), "Vouched: zero evidence hash");

        unchecked {
            credentialId = ++_credentialCount;
        }

        // Single cold-write batch — all fields in one slot/mapping entry
        _credentials[credentialId] = Credential({
            id: credentialId,
            contributor: contributor,
            project: project,
            description: description,
            evidenceHash: evidenceHash,
            issuedAt: block.timestamp
        });

        _contributorCredentials[contributor].push(credentialId);

        emit CredentialIssued(
            credentialId,
            contributor,
            project,
            description,
            evidenceHash,
            block.timestamp
        );
    }

    // =========================================================================
    // View functions
    // =========================================================================

    /**
     * @notice Get a credential by ID.
     * @param credentialId The credential ID (1-indexed).
     * @return The Credential struct.
     */
    function getCredential(uint256 credentialId) external view returns (Credential memory) {
        require(credentialId > 0 && credentialId <= _credentialCount, "Vouched: credential not found");
        return _credentials[credentialId];
    }

    /**
     * @notice Get all credential IDs for a contributor.
     * @param contributor The contributor's address.
     * @return Array of credential IDs.
     */
    function getContributorCredentialIds(address contributor) external view returns (uint256[] memory) {
        return _contributorCredentials[contributor];
    }

    /**
     * @notice Total number of credentials issued.
     */
    function totalCredentials() external view returns (uint256) {
        return _credentialCount;
    }
}
