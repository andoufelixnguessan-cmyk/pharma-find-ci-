const SUPABASE_URL="https://oydmfedmawqfsnijjnnz.supabase.co";
const SUPABASE_KEY="sb_publishable_amJBPBkXLz3puKuBI_WbwQ_VuDeIdEB";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const el=id=>document.getElementById(id);
let pharmacies=[],cities=[];
const say=(id,msg)=>{el(id).textContent=msg;};
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function setLogin(show){el("login-panel").hidden=!show;el("dashboard").hidden=show;}
async function requireAdmin(){
 const {data:{session}}=await db.auth.getSession();
 if(!session){setLogin(true);return false;}
 const {data:{user}}=await db.auth.getUser();
 if(user?.app_metadata?.role!=="admin"){await db.auth.signOut();setLogin(true);say("login-message","Ce compte n'a pas les droits administrateur.");return false;}
 el("welcome").textContent=user.email||"Administrateur";
 setLogin(false);await refreshAll();return true;
}
el("login-form").addEventListener("submit",async e=>{e.preventDefault();say("login-message","Connexion…");const {error}=await db.auth.signInWithPassword({email:el("email").value,password:el("password").value});if(error){say("login-message","Connexion impossible. Vérifiez vos identifiants.");return;}await requireAdmin();});
el("logout").addEventListener("click",async()=>{await db.auth.signOut();setLogin(true);});
async function refreshAll(){
 await Promise.all([loadCities(),loadPharmacies(),loadStats()]);
}
async function loadCities(){
 const {data,error}=await db.from("cities").select("id,name,commune,region").order("name");
 if(error){say("pharmacy-message","Erreur de chargement des villes.");return;}
 cities=data||[];
 const opts='<option value="">Choisir une ville</option>'+cities.map(c=>'<option value="'+c.id+'">'+esc(c.commune && c.commune!==c.name ? c.commune+" — "+c.name : c.name)+'</option>').join("");
 el("pharmacy-city").innerHTML=opts;
}
async function loadPharmacies(){
 const {data,error}=await db.from("pharmacies").select("id,name,address,neighborhood,phone,latitude,longitude,license_status,verification_status,city_id,cities(name,commune)").order("name").limit(1000);
 if(error){el("pharmacy-list").innerHTML='<tr><td colspan="5">Erreur de chargement.</td></tr>';return;}
 pharmacies=data||[];renderList();
 el("duty-pharmacy").innerHTML='<option value="">Choisir une pharmacie</option>'+pharmacies.map(p=>'<option value="'+p.id+'">'+esc(p.name+' — '+(p.cities?.name||"Ville non renseignée"))+'</option>').join("");
}
function renderList(){
 const term=el("filter-pharmacies").value.trim().toLocaleLowerCase("fr");
 const rows=pharmacies.filter(p=>(p.name+" "+(p.cities?.name||"")+" "+(p.cities?.commune||"")+" "+(p.neighborhood||"")+" "+(p.address||"")).toLocaleLowerCase("fr").includes(term));
 el("pharmacy-list").innerHTML=rows.map(p=>'<tr><td><strong>'+esc(p.name)+'</strong><br><small>'+esc(p.address||p.neighborhood||"")+'</small></td><td>'+esc([p.cities?.commune,p.cities?.name].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(" — ")||"—")+'</td><td><span class="status-tag">'+esc(p.verification_status)+'</span></td><td>'+esc(p.license_status)+'</td><td><button class="table-action" data-edit="'+p.id+'">Modifier</button><button class="table-action delete" data-delete="'+p.id+'">Supprimer</button></td></tr>').join("")||'<tr><td colspan="5">Aucune pharmacie enregistrée.</td></tr>';
}
async function loadStats(){
 const [a,b,c,d]=await Promise.all([
 db.from("pharmacies").select("id",{count:"exact",head:true}),
 db.from("pharmacies").select("id",{count:"exact",head:true}).eq("verification_status","verified"),
 db.from("duty_schedules").select("id",{count:"exact",head:true}).eq("status","published"),
 db.from("cities").select("id",{count:"exact",head:true})
 ]);
 el("stat-pharmacies").textContent=a.count??"—";el("stat-verified").textContent=b.count??"—";el("stat-duties").textContent=c.count??"—";el("stat-cities").textContent=d.count??"—";
}
function resetPharmacy(){el("pharmacy-form").reset();el("pharmacy-id").value="";el("pharmacy-form-title").textContent="Ajouter une pharmacie";el("pharmacy-form").classList.remove("is-editing");el("pharmacy-form").querySelector('button[type="submit"]').textContent="Enregistrer";say("pharmacy-message","");}
el("reset-pharmacy").addEventListener("click",resetPharmacy);
el("filter-pharmacies").addEventListener("input",renderList);
el("pharmacy-list").addEventListener("click",async e=>{
 const id=e.target.dataset.edit||e.target.dataset.delete;if(!id)return;
 const p=pharmacies.find(x=>x.id===id);if(!p)return;
 if(e.target.dataset.edit!==undefined){
 el("pharmacy-id").value=p.id;el("pharmacy-name").value=p.name;el("pharmacy-city").value=p.city_id||"";el("pharmacy-neighborhood").value=p.neighborhood||"";el("pharmacy-address").value=p.address||"";el("pharmacy-phone").value=p.phone||"";el("pharmacy-lat").value=p.latitude??"";el("pharmacy-lng").value=p.longitude??"";el("license-status").value=p.license_status;el("verification").value=p.verification_status;el("pharmacy-form-title").textContent="Modification : "+p.name;el("pharmacy-form").classList.add("is-editing");el("pharmacy-form").querySelector('button[type="submit"]').textContent="Enregistrer les modifications";say("pharmacy-message","Vous modifiez une fiche déjà enregistrée. Les changements seront appliqués après enregistrement.");window.scrollTo({top:0,behavior:"smooth"});
 }else if(confirm("Supprimer la fiche « "+p.name+" » ? Cette action est définitive.")){
 const {error}=await db.from("pharmacies").delete().eq("id",id);say("pharmacy-message",error?"Suppression impossible.":"Pharmacie supprimée.");await refreshAll();
 }
});
el("pharmacy-form").addEventListener("submit",async e=>{
 e.preventDefault();const id=el("pharmacy-id").value;
 const payload={name:el("pharmacy-name").value.trim(),city_id:el("pharmacy-city").value||null,neighborhood:el("pharmacy-neighborhood").value.trim()||null,address:el("pharmacy-address").value.trim()||null,phone:el("pharmacy-phone").value.trim()||null,latitude:el("pharmacy-lat").value===""?null:Number(el("pharmacy-lat").value),longitude:el("pharmacy-lng").value===""?null:Number(el("pharmacy-lng").value),license_status:el("license-status").value,verification_status:el("verification").value,verified_at:el("verification").value==="verified"?new Date().toISOString():null};
 const {error}=id?await db.from("pharmacies").update(payload).eq("id",id):await db.from("pharmacies").insert(payload);
 if(error){console.error("Erreur enregistrement pharmacie",error);say("pharmacy-message","Enregistrement impossible : "+(error.message||"vérifiez vos droits et les champs obligatoires."));return;}
 say("pharmacy-message",id?"Modifications enregistrées et publiées.":"Pharmacie enregistrée.");resetPharmacy();await refreshAll();
});
el("duty-form").addEventListener("submit",async e=>{
 e.preventDefault();const start=new Date(el("duty-start").value),end=new Date(el("duty-end").value);
 if(!(end>start)){say("duty-message","La date de fin doit être après la date de début.");return;}
 const payload={pharmacy_id:el("duty-pharmacy").value,starts_at:start.toISOString(),ends_at:end.toISOString(),status:el("duty-status").value,source_reference:el("duty-source").value.trim()||null,published_at:el("duty-status").value==="published"?new Date().toISOString():null};
 const {error}=await db.from("duty_schedules").insert(payload);say("duty-message",error?"Impossible d'enregistrer la garde.":"Garde enregistrée.");if(!error){el("duty-form").reset();await loadStats();}
});
el("city-form").addEventListener("submit",async e=>{
 e.preventDefault();const payload={name:el("city-name").value.trim(),commune:el("city-commune").value.trim()||null,region:el("city-region").value.trim()||null};
 const {error}=await db.from("cities").insert(payload);say("city-message",error?"Impossible d'ajouter cette ville ou commune.":"Localité ajoutée.");if(!error){el("city-form").reset();await refreshAll();}
});
requireAdmin();
