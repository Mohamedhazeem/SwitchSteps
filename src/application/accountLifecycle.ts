// Account lifecycle (Slice 9) — FR-040/042/047: account + cloud-record deletion
// is a separate, confirmed, clearly-labelled action. Cloud deletion removes the
// parent document and account; local IndexedDB records DELIBERATELY remain and
// the UI must say so (local deletion is the separate local-history action).

export interface ProfilePortLike {
  deleteAccount: () => Promise<void>;
}

export interface AccountDeletionResult {
  cloudDeleted: boolean;
  /** Always true by design — local and cloud stores are separate (constitution IV). */
  localRecordsKept: boolean;
}

export async function deleteAccountRecords(
  deps: { profilePort: ProfilePortLike },
  input: { confirmed: boolean },
): Promise<AccountDeletionResult> {
  if (!input.confirmed) {
    throw new Error("confirmation_required: account deletion is irreversible and must be explicitly confirmed");
  }
  await deps.profilePort.deleteAccount(); // throws honestly on not_signed_in / failure (EC-42)
  return { cloudDeleted: true, localRecordsKept: true };
}
