"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api-client";

type RegionMember = {
  id: string;
  name: string;
  email: string;
  role: "mr" | "admin";
  status: string;
};

type ManagedRegion = {
  id: string;
  name: string;
  city: string;
  visitCount: number;
  mrs: RegionMember[];
  regionalAdmins: RegionMember[];
};

const emptyForm = { name: "", city: "" };
const emptyMemberForm = {
  name: "",
  email: "",
  password: "",
  phone: "",
  role: "mr" as "mr" | "admin",
  regionId: "",
};

export default function RegionsPage() {
  const { activeUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const [regions, setRegions] = useState<ManagedRegion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [memberFormOpen, setMemberFormOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberForm, setMemberForm] = useState(emptyMemberForm);
  const [savingMember, setSavingMember] = useState(false);

  const loadRegions = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.getManagedRegions();
      setRegions(result.regions);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load regions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (activeUser?.role !== "head_admin") {
      router.replace("/dashboard");
      return;
    }
    void loadRegions();
  }, [activeUser, authLoading, loadRegions, router]);

  const startCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormOpen(true);
    setError("");
    setNotice("");
  };

  const startEdit = (region: ManagedRegion) => {
    setEditingId(region.id);
    setForm({ name: region.name, city: region.city });
    setFormOpen(true);
    setError("");
    setNotice("");
  };

  const cancelForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const startAddMember = (region: ManagedRegion, role: "mr" | "admin") => {
    setEditingMemberId(null);
    setMemberForm({ ...emptyMemberForm, role, regionId: region.id });
    setMemberFormOpen(true);
    setError("");
    setNotice("");
  };

  const startEditMember = (member: RegionMember, regionId: string) => {
    setEditingMemberId(member.id);
    setMemberForm({ ...emptyMemberForm, role: member.role, regionId });
    setMemberFormOpen(true);
    setError("");
    setNotice("");
  };

  const cancelMemberForm = () => {
    setMemberFormOpen(false);
    setEditingMemberId(null);
    setMemberForm(emptyMemberForm);
  };

  const saveMember = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingMember(true);
    setError("");
    setNotice("");
    try {
      if (editingMemberId) {
        await api.updateManagedMember(editingMemberId, {
          role: memberForm.role,
          regionId: memberForm.regionId,
        });
        setNotice("Regional user updated.");
      } else {
        await api.createManagedMember(memberForm);
        setNotice("Regional user added.");
      }
      cancelMemberForm();
      await loadRegions();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save regional user.");
    } finally {
      setSavingMember(false);
    }
  };

  const saveRegion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (editingId) {
        await api.updateRegion(editingId, form);
        setNotice("Region updated.");
      } else {
        await api.createRegion(form);
        setNotice("Region added.");
      }
      cancelForm();
      await loadRegions();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save region.");
    } finally {
      setSaving(false);
    }
  };

  const deleteRegion = async (region: ManagedRegion) => {
    const confirmed = window.confirm(
      `Delete ${region.name} (${region.city})? This permanently deletes the region and its ${region.mrs.length} MR(s) and ${region.regionalAdmins.length} regional admin(s). Global Head Admin accounts, clients, and historical activity records will be kept.`
    );
    if (!confirmed) return;

    setDeletingId(region.id);
    setError("");
    setNotice("");
    try {
      await api.deleteRegion(region.id);
      setRegions((current) => current.filter((item) => item.id !== region.id));
      setNotice(`${region.name} and its assigned regional users were deleted.`);
      if (editingId === region.id) cancelForm();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete region.");
    } finally {
      setDeletingId(null);
    }
  };

  if (authLoading || !activeUser || activeUser.role !== "head_admin") {
    return (
      <div className="page-content" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="page-content fade-in">
      <div className="flex-between" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="page-title">Regions</h1>
          <p className="page-subtitle" style={{ marginBottom: 0 }}>
            Review visits and manage regional users, roles, and assignments.
          </p>
        </div>
        {!formOpen && (
          <button className="btn btn-primary" onClick={startCreate}>
            Add Region
          </button>
        )}
      </div>

      {error && <p role="alert" style={{ color: "var(--danger, #b42318)", marginBottom: 16 }}>{error}</p>}
      {notice && <p role="status" style={{ color: "var(--accent)", marginBottom: 16 }}>{notice}</p>}

      {formOpen && (
        <form className="card" onSubmit={saveRegion} style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>
            {editingId ? "Edit Region" : "Add Region"}
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <label className="form-label">
              Region name
              <input
                className="form-input"
                value={form.name}
                maxLength={100}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                required
              />
            </label>
            <label className="form-label">
              City
              <input
                className="form-input"
                value={form.city}
                maxLength={100}
                onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))}
                required
              />
            </label>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Save Changes" : "Create Region"}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={cancelForm} disabled={saving}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {memberFormOpen && (
        <form className="card" onSubmit={saveMember} style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>
            {editingMemberId ? "Edit Regional User" : "Add Regional User"}
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            {!editingMemberId && (
              <>
                <label className="form-label">
                  Full name
                  <input
                    className="form-input"
                    value={memberForm.name}
                    maxLength={100}
                    onChange={(event) => setMemberForm((current) => ({ ...current, name: event.target.value }))}
                    required
                  />
                </label>
                <label className="form-label">
                  Work email
                  <input
                    className="form-input"
                    type="email"
                    value={memberForm.email}
                    maxLength={254}
                    onChange={(event) => setMemberForm((current) => ({ ...current, email: event.target.value }))}
                    required
                  />
                </label>
                <label className="form-label">
                  Password (12-72 characters)
                  <input
                    className="form-input"
                    type="password"
                    autoComplete="new-password"
                    value={memberForm.password}
                    minLength={12}
                    maxLength={72}
                    onChange={(event) => setMemberForm((current) => ({ ...current, password: event.target.value }))}
                    required
                  />
                </label>
                <label className="form-label">
                  Phone
                  <input
                    className="form-input"
                    type="tel"
                    value={memberForm.phone}
                    maxLength={30}
                    onChange={(event) => setMemberForm((current) => ({ ...current, phone: event.target.value }))}
                  />
                </label>
              </>
            )}
            <label className="form-label">
              Role
              <select
                className="form-select"
                value={memberForm.role}
                onChange={(event) => setMemberForm((current) => ({ ...current, role: event.target.value as "mr" | "admin" }))}
              >
                <option value="mr">Medical Representative</option>
                <option value="admin">Regional Admin</option>
              </select>
            </label>
            <label className="form-label">
              Region
              <select
                className="form-select"
                value={memberForm.regionId}
                onChange={(event) => setMemberForm((current) => ({ ...current, regionId: event.target.value }))}
                required
              >
                <option value="" disabled>Select region</option>
                {regions.map((region) => (
                  <option key={region.id} value={region.id}>{region.name} ({region.city})</option>
                ))}
              </select>
            </label>
          </div>
          {editingMemberId && (
            <p style={{ color: "var(--text-secondary)", fontSize: 12, marginTop: 12 }}>
              Changing a user&apos;s role or region will sign them out of existing sessions.
            </p>
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={savingMember}>
              {savingMember ? "Saving..." : editingMemberId ? "Save Changes" : "Add User"}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={cancelMemberForm} disabled={savingMember}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Region</th>
                <th>All-time visits</th>
                <th>MRs</th>
                <th>Regional admins</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ textAlign: "center" }}><span className="spinner" /></td></tr>
              ) : regions.map((region) => (
                <tr key={region.id}>
                  <td>
                    <strong>{region.name}</strong>
                    <div style={{ color: "var(--text-secondary)", fontSize: 12, marginTop: 3 }}>{region.city}</div>
                  </td>
                  <td>{region.visitCount.toLocaleString()}</td>
                  <td>
                    {region.mrs.length ? region.mrs.map((mr) => (
                      <div key={mr.id} style={{ marginBottom: 6 }}>
                        <strong style={{ fontSize: 13 }}>{mr.name}</strong>
                        <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>{mr.email}</div>
                        <button className="btn btn-secondary btn-sm" onClick={() => startEditMember(mr, region.id)} style={{ marginTop: 4 }}>
                          Edit role/region
                        </button>
                      </div>
                    )) : <span style={{ color: "var(--text-muted)" }}>None</span>}
                    <div>
                      <button className="btn btn-secondary btn-sm" onClick={() => startAddMember(region, "mr")} style={{ marginTop: 4 }}>
                        Add MR
                      </button>
                    </div>
                  </td>
                  <td>
                    {region.regionalAdmins.length ? region.regionalAdmins.map((admin) => (
                      <div key={admin.id} style={{ marginBottom: 6 }}>
                        <strong style={{ fontSize: 13 }}>{admin.name}</strong>
                        <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>{admin.email}</div>
                        <button className="btn btn-secondary btn-sm" onClick={() => startEditMember(admin, region.id)} style={{ marginTop: 4 }}>
                          Edit role/region
                        </button>
                      </div>
                    )) : <span style={{ color: "var(--text-muted)" }}>None</span>}
                    <div>
                      <button className="btn btn-secondary btn-sm" onClick={() => startAddMember(region, "admin")} style={{ marginTop: 4 }}>
                        Add Regional Admin
                      </button>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => startEdit(region)}>
                        Edit
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => void deleteRegion(region)}
                        disabled={deletingId === region.id}
                      >
                        {deletingId === region.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && regions.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ color: "var(--text-muted)", textAlign: "center" }}>
                    No regions yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
