
import { useCallback, useEffect, useState } from "react";
import {
  UsersRound,
  Plus,
  Link as LinkIcon,
  Copy,
  RefreshCw,
  Crown,
  Shield,
  ArrowLeft,
  Check,
  CalendarDays,
  UserRound,
} from "lucide-react";

import {
  createGroup,
  createInvite,
  getGroupMembers,
  getMyGroups,
  joinGroup,
} from "../services/groupService";

import type { CodingGroup } from "../types/group";
import type { GroupMember } from "../types/user";

interface MyGroup {
  group: CodingGroup;
  role: "admin" | "member";
}

export default function Groups() {
  const [groups, setGroups] = useState<MyGroup[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<MyGroup | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);

  const [groupName, setGroupName] = useState("");
  const [description, setDescription] = useState("");
  const [inviteCode, setInviteCode] = useState("");

  const [generatedCode, setGeneratedCode] = useState("");
  const [inviteExpiry, setInviteExpiry] = useState("");

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [membersLoading, setMembersLoading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getMyGroups();
      setGroups(result);

      setSelectedGroup((current) => {
        if (!current) return null;

        return result.find(
          (item) => item.group.id === current.group.id
        ) || null;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load your groups."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    if (!selectedGroup) {
      setMembers([]);
      setGeneratedCode("");
      setInviteExpiry("");
      return;
    }

    let active = true;

    async function loadMembers() {
      setMembersLoading(true);

      try {
        const result = await getGroupMembers(selectedGroup!.group.id);

        if (active) {
          setMembers(result);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load members."
          );
        }
      } finally {
        if (active) {
          setMembersLoading(false);
        }
      }
    }

    void loadMembers();

    return () => {
      active = false;
    };
  }, [selectedGroup]);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setActionLoading(true);
    setMessage("");
    setError("");

    try {
      const result = await createGroup({
        name: groupName,
        description,
      });

      setMessage(result.message);
      setGroupName("");
      setDescription("");

      await loadGroups();

      const created = await getMyGroups();
      const newGroup = created.find(
        (item) => item.group.id === result.groupId
      );

      if (newGroup) {
        setSelectedGroup(newGroup);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create group.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleJoin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setActionLoading(true);
    setMessage("");
    setError("");

    try {
      const result = await joinGroup(inviteCode);

      setMessage(result.message);
      setInviteCode("");

      const updatedGroups = await getMyGroups();
      setGroups(updatedGroups);

      const joined = updatedGroups.find(
        (item) => item.group.id === result.groupId
      );

      if (joined) {
        setSelectedGroup(joined);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join group.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCreateInvite() {
    if (!selectedGroup) return;

    setActionLoading(true);
    setMessage("");
    setError("");
    setGeneratedCode("");

    try {
      const result = await createInvite(selectedGroup.group.id);

      setGeneratedCode(result.inviteCode);
      setInviteExpiry(result.expiresAt);
      setMessage("Invitation created. Share the code with your friends.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create invitation."
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy. Please select and copy the code manually.");
    }
  }

  function openGroup(item: MyGroup) {
    setSelectedGroup(item);
    setMessage("");
    setError("");
  }

  function backToGroups() {
    setSelectedGroup(null);
    setMessage("");
    setError("");
  }

  return (
    <main className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR COMMUNITY</p>
          <h1>{selectedGroup ? selectedGroup.group.name : "Groups"}</h1>
          <p>
            {selectedGroup
              ? "Your private coding community."
              : "Build your coding circle and compete together."}
          </p>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={() => void loadGroups()}
          disabled={loading}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {message && <div className="notice success-notice">{message}</div>}
      {error && <div className="notice error-notice">{error}</div>}

      {selectedGroup ? (
        <div>
          <button
            type="button"
            className="secondary-button"
            onClick={backToGroups}
            style={{ marginBottom: 20 }}
          >
            <ArrowLeft size={15} />
            All groups
          </button>

          <div className="groups-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">GROUP OVERVIEW</span>
                  <h3>{selectedGroup.group.name}</h3>
                </div>
                <div className="panel-icon">
                  <UsersRound size={20} />
                </div>
              </div>

              <p style={{ color: "var(--text-2)", lineHeight: 1.7 }}>
                {selectedGroup.group.description || "No description added."}
              </p>

              <div style={detailRowStyle}>
                <UsersRound size={17} />
                {selectedGroup.group.memberCount} members
              </div>

              <div style={detailRowStyle}>
                {selectedGroup.role === "admin" ? (
                  <Crown size={17} />
                ) : (
                  <Shield size={17} />
                )}
                Your role: {selectedGroup.role}
              </div>

              {selectedGroup.role === "admin" && (
                <div style={{ marginTop: 25 }}>
                  <h3>Invite friends</h3>
                  <p style={{ color: "var(--text-2)", fontSize: 13 }}>
                    Create a code valid for 7 days and up to 10 uses.
                  </p>

                  <button
                    type="button"
                    className="groups-form"
                    onClick={() => void handleCreateInvite()}
                    disabled={actionLoading}
                    style={primaryButtonStyle}
                  >
                    <LinkIcon size={16} />
                    {actionLoading ? "Creating..." : "Generate invitation"}
                  </button>

                  {generatedCode && (
                    <div style={inviteBoxStyle}>
                      <p className="eyebrow">INVITATION CODE</p>
                      <strong style={codeStyle}>{generatedCode}</strong>

                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => void handleCopy(generatedCode)}
                      >
                        {copied ? <Check size={15} /> : <Copy size={15} />}
                        {copied ? "Copied" : "Copy code"}
                      </button>

                      <p style={mutedStyle}>
                        Expires: {new Date(inviteExpiry).toLocaleString()}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">COMMUNITY</span>
                  <h3>Members</h3>
                </div>
                <div className="panel-icon">
                  <UsersRound size={20} />
                </div>
              </div>

              {membersLoading ? (
                <p style={mutedStyle}>Loading members...</p>
              ) : members.length === 0 ? (
                <div className="empty-state compact">
                  <UserRound size={25} />
                  <h4>No members found</h4>
                </div>
              ) : (
                <div style={{ display: "grid", gap: 12, marginTop: 20 }}>
                  {members.map((member) => (
                    <div key={member.uid} style={memberRowStyle}>
                      <div className="avatar">
                        {member.displayName?.charAt(0).toUpperCase() || "U"}
                      </div>

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <strong style={{ display: "block", fontSize: 13 }}>
                          {member.displayName}
                        </strong>
                        <span style={mutedStyle}>@{member.username}</span>
                      </div>

                      {member.role === "admin" && (
                        <span style={adminBadgeStyle}>
                          <Crown size={12} /> Admin
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        <>
          <div className="groups-grid">
            <section className="panel">
              <h2>Create a group</h2>
              <p>Start your own private coding competition.</p>

              <form onSubmit={handleCreate} className="groups-form">
                <label htmlFor="groupName">Group name</label>
                <input
                  id="groupName"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. The Daily Coders"
                  minLength={3}
                  maxLength={40}
                  required
                />

                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What is your group about?"
                  maxLength={300}
                  rows={4}
                />

                <button type="submit" disabled={actionLoading}>
                  <Plus size={16} />
                  {actionLoading ? "Creating..." : "Create group"}
                </button>
              </form>
            </section>

            <section className="panel">
              <h2>Join a group</h2>
              <p>Enter an invitation code shared by a group admin.</p>

              <form onSubmit={handleJoin} className="groups-form">
                <label htmlFor="inviteCode">Invitation code</label>
                <input
                  id="inviteCode"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Paste your invitation code"
                  required
                />

                <button type="submit" disabled={actionLoading}>
                  <LinkIcon size={16} />
                  {actionLoading ? "Joining..." : "Join group"}
                </button>
              </form>
            </section>
          </div>

          <div className="section-heading">
            <div>
              <h3>Your groups</h3>
              <p>Open a group to see its members and invitations.</p>
            </div>
            <span style={mutedStyle}>
              {groups.length} {groups.length === 1 ? "group" : "groups"}
            </span>
          </div>

          {loading ? (
            <div className="panel">
              <p style={mutedStyle}>Loading your groups...</p>
            </div>
          ) : groups.length === 0 ? (
            <div className="panel empty-state">
              <div className="empty-icon">
                <UsersRound size={25} />
              </div>
              <h4>You haven't joined any groups yet</h4>
              <p>Create a group or enter an invitation code to join your friends.</p>
            </div>
          ) : (
            <div className="groups-grid">
              {groups.map((item) => (
                <button
                  key={item.group.id}
                  type="button"
                  className="panel"
                  onClick={() => openGroup(item)}
                  style={groupCardStyle}
                >
                  <div className="panel-heading">
                    <div style={{ textAlign: "left" }}>
                      <h3 style={{ color: "var(--text)", margin: 0 }}>
                        {item.group.name}
                      </h3>
                      <span style={mutedStyle}>
                        {item.role === "admin" ? "Administrator" : "Member"}
                      </span>
                    </div>
                    <div className="panel-icon">
                      {item.role === "admin" ? (
                        <Crown size={19} />
                      ) : (
                        <UsersRound size={19} />
                      )}
                    </div>
                  </div>

                  <p style={cardDescriptionStyle}>
                    {item.group.description || "No description added."}
                  </p>

                  <div style={detailRowStyle}>
                    <UsersRound size={15} />
                    {item.group.memberCount} members
                  </div>

                  <div style={detailRowStyle}>
                    <CalendarDays size={15} />
                    {item.group.createdAt?.toDate
                      ? item.group.createdAt.toDate().toLocaleDateString()
                      : "Recently created"}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}

const detailRowStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 9,
  marginTop: 13,
  color: "var(--text-2)",
  fontSize: 13,
};

const memberRowStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: 12,
  border: "1px solid var(--border)",
  borderRadius: 10,
  background: "var(--surface-2)",
};

const adminBadgeStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  padding: "5px 8px",
  borderRadius: 20,
  background: "var(--accent-light)",
  color: "var(--accent)",
  fontSize: 11,
  fontWeight: 700,
};

const groupCardStyle: React.CSSProperties = {
  width: "100%",
  color: "var(--text)",
  textAlign: "left",
  cursor: "pointer",
  font: "inherit",
};

const cardDescriptionStyle: React.CSSProperties = {
  minHeight: 40,
  margin: "17px 0",
  color: "var(--text-2)",
  fontSize: 13,
  lineHeight: 1.6,
};

const primaryButtonStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  width: "100%",
  padding: 12,
  border: "none",
  borderRadius: 9,
  background: "var(--accent)",
  color: "#fff",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 700,
};

const inviteBoxStyle: React.CSSProperties = {
  display: "grid",
  gap: 12,
  marginTop: 16,
  padding: 16,
  border: "1px solid var(--border)",
  borderRadius: 10,
  background: "var(--surface-2)",
};

const codeStyle: React.CSSProperties = {
  display: "block",
  overflowWrap: "anywhere",
  fontSize: 14,
  letterSpacing: 1,
  color: "var(--accent)",
};

const mutedStyle: React.CSSProperties = {
  color: "var(--text-3)",
  fontSize: 12,
};
