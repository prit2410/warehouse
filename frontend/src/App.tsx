import React, { useCallback, useEffect, useState } from "react";
import { apiFetch, getToken, setToken } from "./api";
import { AuditorResponse, GridLocation, MapResponse, Role, User } from "./types";

type Tab = "map" | "auditor" | "admin";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [tab, setTab] = useState<Tab>("map");
  const [mapData, setMapData] = useState<MapResponse | null>(null);
  const [selectedCode, setSelectedCode] = useState("A2");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [palletNumber, setPalletNumber] = useState("");
  const [barcode, setBarcode] = useState("");
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [destLocation, setDestLocation] = useState("A2");
  const [auditorData, setAuditorData] = useState<AuditorResponse | null>(null);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<Role>("TECHNICIAN");

  useEffect(() => {
    if (!getToken()) { setAuthLoading(false); return; }
    apiFetch<User>("/api/auth/me/")
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setAuthLoading(false));
  }, []);

  const fetchMap = useCallback(async () => {
    if (!getToken()) return;
    try { setMapData(await apiFetch<MapResponse>("/api/warehouse/map/")); } catch {}
  }, []);
  const fetchAuditor = useCallback(async () => {
    try { setAuditorData(await apiFetch<AuditorResponse>("/api/auditor/dashboard/")); }
    catch (err) { setFeedback({ type:"error", text: err instanceof Error ? err.message : "Failed to load dashboard" }); }
  }, []);
  const fetchUsers = useCallback(async () => {
    try { setUsersList(await apiFetch<User[]>("/api/admin/users/")); }
    catch (err) { setFeedback({ type:"error", text: err instanceof Error ? err.message : "Failed to load users" }); }
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchMap();
    const interval = setInterval(fetchMap, 2500);
    return () => clearInterval(interval);
  }, [user, fetchMap]);
  useEffect(() => {
    if (!user) return;
    if (tab === "auditor") fetchAuditor();
    if (tab === "admin") fetchUsers();
  }, [user, tab, fetchAuditor, fetchUsers]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    try {
      const res = await apiFetch<{token:string; user:User}>("/api/auth/login/", {
        method:"POST", body:JSON.stringify({username,password}),
      });
      setToken(res.token); setUser(res.user); setTab("map");
    } catch (err) { setAuthError(err instanceof Error ? err.message : "Login failed"); }
  };
  const handleLogout = async () => {
    try { await apiFetch("/api/auth/logout/", { method:"POST" }); } catch {}
    setToken(null); setUser(null); setMapData(null);
  };
  const openLoadModal = (defaultSlot?: string) => {
    const freeSlots = mapData?.locations.filter(l => l.kind === "storage" && !l.occupied) || [];
    setDestLocation(defaultSlot && defaultSlot !== "A1" ? defaultSlot : freeSlots[0]?.code || "A2");
    setPalletNumber(""); setBarcode(""); setItemName(""); setQuantity("1"); setShowLoadModal(true);
  };
  const handleLoadSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setFeedback(null);
    try {
      const res = await apiFetch<{detail:string}>("/api/warehouse/load/", {
        method:"POST", body:JSON.stringify({pallet_number:palletNumber, barcode, item_name:itemName, quantity:Number(quantity), destination_location:destLocation}),
      });
      setShowLoadModal(false); setFeedback({type:"success", text:res.detail}); await fetchMap();
    } catch (err) { setFeedback({type:"error", text:err instanceof Error ? err.message : "Load failed"}); }
  };
  const handleUnload = async (code:string) => {
    setFeedback(null);
    try {
      const res = await apiFetch<{detail:string}>(`/api/warehouse/unload/${code}/`, {method:"POST"});
      setFeedback({type:"success", text:res.detail}); await fetchMap();
    } catch (err) { setFeedback({type:"error", text:err instanceof Error ? err.message : "Unload failed"}); }
  };
  const handleCreateUser = async (e:React.FormEvent) => {
    e.preventDefault(); setFeedback(null);
    try {
      await apiFetch("/api/admin/users/", {method:"POST", body:JSON.stringify({username:newUsername,password:newPassword,role:newRole,is_active:true})});
      setFeedback({type:"success", text:`Created user ${newUsername}`});
      setNewUsername(""); setNewPassword(""); await fetchUsers();
    } catch (err) { setFeedback({type:"error", text:err instanceof Error ? err.message : "Create failed"}); }
  };
  const handleUpdateUser = async (target:User, patch:Partial<User> & {password?:string}) => {
    try {
      await apiFetch(`/api/admin/users/${target.id}/`, {method:"PATCH", body:JSON.stringify(patch)});
      setFeedback({type:"success", text:`Updated ${target.username}.`}); await fetchUsers();
    } catch (err) { setFeedback({type:"error", text:err instanceof Error ? err.message : "Update failed"}); }
  };
  const handleDeleteUser = async (target:User) => {
    try {
      await apiFetch(`/api/admin/users/${target.id}/`, {method:"DELETE"});
      setFeedback({type:"success", text:`Removed ${target.username}.`}); await fetchUsers();
    } catch (err) { setFeedback({type:"error", text:err instanceof Error ? err.message : "Delete failed"}); }
  };

  if (authLoading) return <div className="container">Loading session...</div>;
  if (!user) return (
    <div className="container" style={{maxWidth:420,marginTop:"4rem"}}>
      <div className="card"><h1>ASRS Warehouse Login</h1>
        {authError && <div className="banner-error" role="alert">{authError}</div>}
        <form onSubmit={handleLogin}>
          <div className="form-group"><label htmlFor="username">Username</label><input id="username" value={username} onChange={e=>setUsername(e.target.value)} required /></div>
          <div className="form-group"><label htmlFor="password">Password</label><input id="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} required /></div>
          <button type="submit" className="btn btn-primary" style={{width:"100%"}}>Sign In</button>
        </form>
      </div>
    </div>
  );

  const canOperate = user.role === "TECHNICIAN" || user.role === "ADMIN";
  const canAudit = user.role === "AUDITOR" || user.role === "ADMIN";
  const isAdmin = user.role === "ADMIN";
  const selectedSlot:GridLocation|undefined = mapData?.locations.find(l=>l.code===selectedCode);
  const freeStorageSlots = mapData?.locations.filter(l=>l.kind==="storage"&&!l.occupied)||[];

  return (
    <div>
      <header className="topbar">
        <div><strong>ASRS Warehouse</strong> &middot; <span data-testid="user-badge">{user.username} ({user.role})</span></div>
        <nav className="nav-tabs" aria-label="Primary Navigation">
          <button className={tab==="map"?"active":""} onClick={()=>setTab("map")}>Warehouse Map</button>
          {canAudit && <button className={tab==="auditor"?"active":""} onClick={()=>setTab("auditor")}>Auditor Dashboard</button>}
          {isAdmin && <button className={tab==="admin"?"active":""} onClick={()=>setTab("admin")}>User Management</button>}
          <button onClick={handleLogout}>Logout</button>
        </nav>
      </header>
      <main className="container">
        {feedback && <div className={feedback.type==="error"?"banner-error":"banner-success"} role="status">{feedback.text}</div>}
        <section className="card" aria-label="Shuttle Status"><strong>Shuttle Status:</strong>{" "}
          {mapData?.shuttle ? <span data-testid="shuttle-status">ID: <strong>{mapData.shuttle.identifier}</strong> | State: <strong>{mapData.shuttle.status}</strong> | Battery: <strong>{mapData.shuttle.battery_percentage}%</strong></span> : <span>Loading shuttle telemetry...</span>}
        </section>

        {tab==="map" && (
          <div className="layout-grid">
            <section className="card" aria-label="Warehouse Grid">
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:".75rem",flexWrap:"wrap",gap:".5rem"}}>
                <h2 style={{margin:0}}>5×5 Storage Grid</h2>
                {canOperate && <button className="btn btn-primary" onClick={()=>openLoadModal(selectedSlot&&selectedSlot.kind==="storage"&&!selectedSlot.occupied?selectedSlot.code:undefined)}>+ Load Pallet via A1</button>}
              </div>
              <div className="legend" aria-label="Grid Legend">
                <span className="legend-item legend-transfer">⇄ Transfer Point (A1)</span>
                <span className="legend-item legend-free">✓ Free Slot ({mapData?.summary.free_count??0}/24)</span>
                <span className="legend-item legend-occ">■ Occupied Slot ({mapData?.summary.occupied_count??0}/24)</span>
              </div>
              <div className="warehouse-grid" role="grid">
                {mapData?.locations.map(loc=>{
                  const transfer=loc.kind==="transfer";
                  const cls=transfer?"slot-transfer":loc.occupied?"slot-occupied":"slot-free";
                  return <button key={loc.code} type="button" data-testid={`slot-${loc.code}`} aria-label={`${loc.code} ${transfer?"Transfer Point":loc.occupied?`Occupied by ${loc.pallet?.pallet_number}`:"Free"}`}
                    className={`slot-cell ${cls} ${selectedCode===loc.code?"selected":""}`} onClick={()=>setSelectedCode(loc.code)}>
                    <span className="slot-code">{loc.code}</span>
                    <span className="slot-status">{transfer?"⇄ TRANSFER":loc.occupied?"■ OCCUPIED":"✓ FREE"}</span>
                    <span className="slot-sub">{transfer?"Entry / Exit":loc.occupied?loc.pallet?.pallet_number:"Available"}</span>
                  </button>;
                })}
              </div>
            </section>
            <aside className="card" aria-label="Slot Inspector">
              <h2 style={{marginTop:0}}>Location Details: {selectedSlot?.code||selectedCode}</h2>
              {selectedSlot?.kind==="transfer" ? <p><strong>A1 Transfer Point:</strong> Dedicated inbound/outbound shuttle transfer station. Cannot store pallets.</p>
              : selectedSlot?.occupied&&selectedSlot.pallet ? <div data-testid="pallet-details">
                <p><strong>Status:</strong> Occupied</p><p><strong>Pallet Number:</strong> {selectedSlot.pallet.pallet_number}</p>
                <p><strong>Barcode:</strong> {selectedSlot.pallet.barcode}</p><p><strong>Item Name:</strong> {selectedSlot.pallet.item_name}</p><p><strong>Quantity:</strong> {selectedSlot.pallet.quantity}</p>
                {canOperate&&<button type="button" className="btn btn-danger" onClick={()=>handleUnload(selectedSlot.code)}>Unload Pallet via A1</button>}
              </div>
              : <div><p><strong>Status:</strong> Free Storage Slot</p>{canOperate&&selectedSlot&&<button type="button" className="btn btn-primary" onClick={()=>openLoadModal(selectedSlot.code)}>Load into {selectedSlot.code}</button>}</div>}
            </aside>
          </div>
        )}

        {tab==="auditor"&&canAudit&&(
          <section className="card" aria-label="Auditor Dashboard"><h2>Auditor Capacity & 7-Day History</h2>
            {auditorData ? <>
              <div style={{display:"flex",gap:"1.5rem",flexWrap:"wrap",marginBottom:"1rem"}}>
                <div><strong>Current Occupied:</strong> {auditorData.current.occupied_count} / 24</div>
                <div><strong>Current Free:</strong> {auditorData.current.free_count} / 24</div>
                <div><strong>Utilization:</strong> {auditorData.current.utilization_pct}%</div>
              </div><p style={{color:"var(--muted)",fontSize:".9rem"}}>{auditorData.metric_definition}</p>
              <h3>7-Day Occupancy vs. Free Capacity</h3>
              <div style={{display:"grid",gap:".5rem",marginBottom:"1.5rem"}}>{auditorData.history_7d.map(pt=>{
                const occPct=(pt.occupied_count/24)*100;
                return <div key={pt.date}><div style={{display:"flex",justifyContent:"space-between",fontSize:".85rem"}}><span>{pt.date}</span><span>Occupied: {pt.occupied_count} | Free: {pt.free_count}</span></div>
                  <div style={{display:"flex",height:"18px",borderRadius:"4px",overflow:"hidden",border:"1px solid var(--border)"}}><div style={{width:`${occPct}%`,background:"#dc2626"}}/><div style={{width:`${100-occPct}%`,background:"#16a34a"}}/></div></div>;
              })}</div>
              <h3>Active Inventory ({auditorData.active_pallets.length})</h3>
              <table><thead><tr><th>Slot</th><th>Pallet #</th><th>Barcode</th><th>Item</th><th>Qty</th></tr></thead><tbody>{auditorData.active_pallets.map(p=><tr key={p.id}><td>{p.location_code}</td><td>{p.pallet_number}</td><td>{p.barcode}</td><td>{p.item_name}</td><td>{p.quantity}</td></tr>)}</tbody></table>
            </> : <p>Loading auditor metrics...</p>}
          </section>
        )}

        {tab==="admin"&&isAdmin&&(
          <section className="card" aria-label="Admin User Management"><h2>User &amp; Access Management</h2>
            <form onSubmit={handleCreateUser} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:".5rem",marginBottom:"1rem",alignItems:"end"}}>
              <div className="form-group" style={{marginBottom:0}}><label htmlFor="new-username">New Username</label><input id="new-username" value={newUsername} onChange={e=>setNewUsername(e.target.value)} required/></div>
              <div className="form-group" style={{marginBottom:0}}><label htmlFor="new-password">Password</label><input id="new-password" type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} required/></div>
              <div className="form-group" style={{marginBottom:0}}><label htmlFor="new-role">Role</label><select id="new-role" value={newRole} onChange={e=>setNewRole(e.target.value as Role)}><option value="TECHNICIAN">Technician</option><option value="AUDITOR">Auditor</option><option value="ADMIN">Admin</option></select></div>
              <button type="submit" className="btn btn-primary">Create User</button>
            </form>
            <table><thead><tr><th>Username</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>{usersList.map(u=>
              <tr key={u.id}><td>{u.username}</td><td><select aria-label={`Role for ${u.username}`} value={u.role} onChange={e=>handleUpdateUser(u,{role:e.target.value as Role})}><option value="TECHNICIAN">TECHNICIAN</option><option value="AUDITOR">AUDITOR</option><option value="ADMIN">ADMIN</option></select></td><td>{u.is_active?"Active":"Inactive"}</td>
                <td style={{display:"flex",gap:".4rem",flexWrap:"wrap"}}>
                  <button type="button" className="btn" onClick={()=>{const pwd=window.prompt(`Enter new password for ${u.username}:`);if(pwd?.trim())handleUpdateUser(u,{password:pwd.trim()});}}>Reset Password</button>
                  <button type="button" className="btn" onClick={()=>handleUpdateUser(u,{is_active:!u.is_active})}>{u.is_active?"Deactivate":"Activate"}</button>
                  {u.id!==user.id&&<button type="button" className="btn btn-danger" onClick={()=>handleDeleteUser(u)}>Delete</button>}
                </td>
              </tr>)}</tbody></table>
          </section>
        )}
      </main>

      {showLoadModal&&<div className="modal-backdrop" role="dialog" aria-modal="true"><div className="modal-card"><h2 style={{marginTop:0}}>Load Pallet via A1</h2><form onSubmit={handleLoadSubmit}>
        <div className="form-group"><label htmlFor="pallet-number">Pallet Number</label><input id="pallet-number" value={palletNumber} onChange={e=>setPalletNumber(e.target.value)} required/></div>
        <div className="form-group"><label htmlFor="barcode">Barcode</label><input id="barcode" value={barcode} onChange={e=>setBarcode(e.target.value)} required/></div>
        <div className="form-group"><label htmlFor="item-name">Item Name</label><input id="item-name" value={itemName} onChange={e=>setItemName(e.target.value)} required/></div>
        <div className="form-group"><label htmlFor="quantity">Quantity</label><input id="quantity" type="number" min={1} value={quantity} onChange={e=>setQuantity(e.target.value)} required/></div>
        <div className="form-group"><label htmlFor="destination-location">Destination Slot</label><select id="destination-location" value={destLocation} onChange={e=>setDestLocation(e.target.value)}>{freeStorageSlots.map(s=><option key={s.code} value={s.code}>{s.code}</option>)}</select></div>
        <div style={{display:"flex",gap:".5rem",justifyContent:"flex-end"}}><button type="button" className="btn" onClick={()=>setShowLoadModal(false)}>Cancel</button><button type="submit" className="btn btn-primary">Confirm Load</button></div>
      </form></div></div>}
    </div>
  );
}
