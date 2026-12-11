const $=(selector)=>document.querySelector(selector);
const $$=(selector)=>Array.from(document.querySelectorAll(selector));
const statusBox=$("#status");
const createForm=$("#create-form");
const createNote=$("#create-note");
const unlockCard=$("#unlock-card");
const unlockIntro=$("#unlock-intro");
const unlockButton=$("#unlock");
const unlockPassphrase=$("#unlock-passphrase");
const unlockPassphraseWrap=$("#unlock-passphrase-wrap");
const createPassphraseFields=$("#create-passphrase-fields");
const upgradeForm=$("#upgrade-form");
const profilePassphrase=$("#profile-passphrase");
const profilePassphraseWrap=$("#profile-passphrase-wrap");
const profileForm=$("#profile-form");
const profileLockedHint=$("#profile-locked-hint");
const modeText=$("#mode");
const locationText=$("#location");
const lockButton=$("#lock");
const revealButton=$("#reveal");
const loadVaultButton=$("#load-vault");
const appVersionText=$("#app-version");
const photoInput=$("#photo-input");
const photoPreview=$("#photo-preview");
const photoPlaceholder=$("#photo-placeholder");
const photoRemove=$("#photo-remove");
const hardwareCard=$("#hardware-card");
const hardwareState=$("#hardware-state");
const hardwarePair=$("#hardware-pair");
const hardwareCreate=$("#hardware-create");
const previewBar=$("#preview-bar");
let profilePhotoDataUrl="";
let lastStatus=null;
let pairedHardware=null;
let hardwareProbeBusy=false;

function switchView(name){
  $$("[data-view]").forEach(sec=>{sec.hidden=sec.dataset.view!==name;});
  $$(".nav-item[data-view-target]").forEach(btn=>{btn.classList.toggle("is-active",btn.dataset.viewTarget===name);});
}
function switchProfileTab(tab){
  $$("[data-profile-tab]").forEach(btn=>{btn.classList.toggle("is-active",btn.dataset.profileTab===tab);});
  $$("[data-profile-panel]").forEach(panel=>{panel.classList.toggle("is-active",panel.dataset.profilePanel===tab);});
}
document.addEventListener("click",event=>{
  const viewBtn=event.target.closest("[data-view-target]");
  if(viewBtn){switchView(viewBtn.dataset.viewTarget);return;}
  const tabBtn=event.target.closest("[data-profile-tab]");
  if(tabBtn){switchProfileTab(tabBtn.dataset.profileTab);}
});

function humanError(error){
  const code=String(error?.message||error||"");
  const map={
    system_encryption_unavailable:"Le chiffrement système Windows n’est pas disponible.",
    vault_not_found:"Aucun coffre n’existe encore.",
    vault_format_invalid:"Ce fichier n’est pas un coffre Quantic Identity Vault valide.",
    usb_key_missing:"Le fichier d’accès de la clé USB est absent.",
    usb_key_invalid:"Le fichier d’accès USB est invalide.",
    usb_vault_unlock_failed:"Le coffre ne peut pas être déchiffré.",
    usb_passphrase_required:"Une phrase secrète d’au moins 16 caractères est requise, distincte de la clé USB.",
    usb_passphrase_weak:"Choisissez une phrase plus forte, idéalement cinq mots aléatoires.",
    usb_passphrase_invalid:"Phrase secrète erronée, clé USB incompatible ou données endommagées.",
    usb_existing_identity_requires_migration:"Ce coffre existe déjà. Sécurisez-le plutôt que de remplacer une identité liée à SWAPP.",
    usb_upgrade_not_required:"Ce coffre n’a pas besoin de conversion.",
    usb_upgrade_required:"Ancien coffre USB clonable : sécurisez-le avec une phrase secrète avant de vous connecter à SWAPP.",
    legacy_vault_requires_code:"Cet ancien coffre a été créé avec l’ancien système de code local.",
    pc_unlock_failed:"Ce coffre PC ne peut pas être déchiffré sur ce compte Windows.",
    profile_photo_invalid:"La photo sélectionnée n’est pas dans un format accepté.",
    profile_photo_too_large:"La photo est trop volumineuse. Utilisez une image de moins de 2 Mo.",
    identity_locked:"Déverrouillez d’abord l’identité.",
    hardware_webhid_unavailable:"L’accès USB HID n’est pas disponible dans cette version.",
    hardware_device_not_selected:"Aucune Quantic Hardware Key n’a été sélectionnée.",
    hardware_device_not_paired:"Aucune Quantic Hardware Key autorisée n’est connectée.",
    hardware_device_mismatch:"La clé Hardware connectée n’est pas celle liée à cette identité.",
    hardware_device_invalid:"Le périphérique connecté n’est pas une Quantic Hardware Key.",
    hardware_protocol_invalid:"La clé Hardware utilise un protocole incompatible.",
    hardware_request_timeout:"La clé Hardware ne répond pas.",
    hardware_provision_invalid:"La clé Hardware n’a pas pu créer l’identité.",
    hardware_unlock_invalid:"La réponse de déverrouillage matériel est invalide.",
    hardware_signature_invalid:"La signature matérielle est invalide.",
    hardware_vault_key_invalid:"La clé Hardware n’a pas fourni de secret de coffre valide.",
    hardware_vault_key_required:"Reconnectez la Quantic Hardware Key pour enregistrer le profil.",
    hardware_vault_unlock_failed:"La clé Hardware ne peut pas ouvrir ce coffre.",
    hardware_unlock_required:"Cette identité exige la Quantic Hardware Key.",
    hardware_portable_required:"Le mode Hardware se crée depuis la version portable USB."
  };
  const known=Object.entries(map).find(([key])=>code.includes(key));
  return known?known[1]:code;
}

function escapeHtml(value){
  return String(value||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[c]));
}
function setPhoto(dataUrl=""){
  profilePhotoDataUrl=String(dataUrl||"");
  if(profilePhotoDataUrl){
    photoPreview.src=profilePhotoDataUrl;
    photoPreview.hidden=false;
    photoPlaceholder.hidden=true;
  }else{
    photoPreview.removeAttribute("src");
    photoPreview.hidden=true;
    photoPlaceholder.hidden=false;
  }
}
function profileFromForm(form){
  const data=new FormData(form);
  const fields=["firstName","middleNames","lastName","preferredName","birthDate","birthPlace","nationality","gender","email","phone","addressLine1","addressLine2","postalCode","city","region","country","occupation","organization","website","emergencyContactName","emergencyContactPhone","notes"];
  const profile={photoDataUrl:profilePhotoDataUrl};
  for(const field of fields)profile[field]=String(data.get(field)||"");
  return profile;
}
function setProfileForm(profile={}){
  const fields=["firstName","middleNames","lastName","preferredName","birthDate","birthPlace","nationality","gender","email","phone","addressLine1","addressLine2","postalCode","city","region","country","occupation","organization","website","emergencyContactName","emergencyContactPhone","notes"];
  for(const field of fields){
    const input=profileForm.elements.namedItem(field);
    if(input)input.value=profile?.[field]||"";
  }
  setPhoto(profile?.photoDataUrl||"");
}
function basicProfileFromCreate(){
  const data=new FormData(createForm);
  return {firstName:String(data.get("firstName")||""),lastName:String(data.get("lastName")||"")};
}
function hardwareText(text,state="idle"){
  if(!hardwareState)return;
  hardwareState.dataset.state=state;
  hardwareState.textContent=text;
}
function render(status){
  lastStatus=status;
  appVersionText.textContent=status.appVersion?"v"+status.appVersion:"";
  modeText.textContent=status.hardwareMode
    ?"Quantic Hardware · P-256 · privée non exportable"
    :status.usbTwoFactorEnabled?"Mode USB · 2 facteurs"
    :status.needsUsbUpgrade?"Ancien USB · conversion obligatoire"
    :status.vaultMode==="portable"?"Mode portable":"Mode PC · chiffrement Windows";
  locationText.textContent=status.vaultPath||"";
  document.body.dataset.mode=status.vaultMode;

  createForm.hidden=true;
  unlockCard.hidden=true;
  upgradeForm.hidden=true;
  profileForm.hidden=true;
  if(profileLockedHint)profileLockedHint.hidden=false;
  lockButton.hidden=true;
  createPassphraseFields.hidden=status.vaultMode!=="portable";
  unlockPassphraseWrap.hidden=!status.usbTwoFactorEnabled;
  profilePassphraseWrap.hidden=!status.usbTwoFactorEnabled;
  hardwareCard.hidden=status.vaultMode!=="portable";

  if(status.hardwareMode){
    hardwareCreate.hidden=true;
    hardwarePair.textContent="Reconnecter la clé Hardware";
    hardwareText(status.identityAvailable
      ?"Hardware actif · la clé privée reste dans le composant sécurisé."
      :"Identité liée à "+(status.hardwareDeviceId||"la Quantic Hardware Key")+".","hardware");
  }else if(status.vaultMode==="portable"){
    hardwareCreate.hidden=false;
    hardwareCreate.disabled=!pairedHardware;
    hardwarePair.textContent=pairedHardware?"Clé Hardware associée":"Associer une clé Hardware";
    if(pairedHardware)hardwareText("Clé détectée · "+pairedHardware.deviceId,"ready");
    else hardwareText("Option renforcée : identité non copiable avec une Quantic Hardware Key.","idle");
  }

  if(status.identityAvailable&&status.needsUsbUpgrade){
    statusBox.dataset.state="error";
    statusBox.innerHTML="<strong>Migration obligatoire avant connexion</strong><span>Le secret de l’ancienne clé USB était clonable. Définissez une phrase secrète indépendante.</span>";
    upgradeForm.hidden=false;
    lockButton.hidden=false;
    return;
  }
  if(status.identityAvailable){
    statusBox.dataset.state="ready";
    const hardware=status.hardwareMode?" · HARDWARE":"";
    statusBox.innerHTML="<strong>Quantic ID déverrouillé"+hardware+"</strong><span>"+escapeHtml(status.label||status.keyId)+"</span><small>"+escapeHtml(status.keyId||"")+"</small>";
    profileForm.hidden=false;
    if(profileLockedHint)profileLockedHint.hidden=true;
    lockButton.hidden=false;
    setProfileForm(status.profile||{});
    return;
  }

  if(status.legacyVault){
    statusBox.dataset.state="error";
    statusBox.innerHTML="<strong>Ancien coffre protégé par code</strong><span>Il est conservé et sera sauvegardé avant toute nouvelle identité.</span>";
    createNote.textContent="Un nouveau coffre USB sans code peut être créé. L’ancien coffre sera sauvegardé avant remplacement.";
    createForm.hidden=false;
    return;
  }

  if(status.hardwareMode){
    statusBox.dataset.state="locked";
    statusBox.innerHTML="<strong>Identity Vault Hardware verrouillé</strong><span>Connectez la Quantic Hardware Key liée à cette identité, puis cliquez sur Déverrouiller.</span>";
    unlockIntro.textContent="La clé privée n’existe pas dans le coffre USB. La Quantic Hardware Key doit signer physiquement les preuves.";
    unlockCard.hidden=false;
    return;
  }

  if(status.vaultExists&&status.vaultMode==="portable"){
    if(status.usbPresenceAvailable){
      statusBox.dataset.state="locked";
      statusBox.innerHTML=status.needsUsbUpgrade
        ?"<strong>Ancien coffre USB clonable</strong><span>Déverrouillez-le puis configurez une phrase secrète indépendante.</span>"
        :"<strong>Identity Vault verrouillé</strong><span>Clé USB détectée. Phrase secrète nécessaire.</span>";
      unlockIntro.textContent=status.needsUsbUpgrade
        ?"Ancien coffre : après déverrouillage, migration obligatoire avant signature."
        :"Entrez la phrase secrète distincte de la clé USB.";
      unlockCard.hidden=false;
    }else{
      statusBox.dataset.state="error";
      statusBox.innerHTML="<strong>Clé USB incomplète</strong><span>Le coffre est présent mais son fichier d’accès logiciel est absent.</span>";
    }
    return;
  }

  if(status.vaultExists){
    statusBox.dataset.state="locked";
    statusBox.innerHTML="<strong>Identity Vault verrouillé</strong><span>Cliquez sur Déverrouiller.</span>";
    unlockIntro.textContent="Déverrouillage local.";
    unlockCard.hidden=false;
    return;
  }

  statusBox.dataset.state="empty";
  statusBox.innerHTML="<strong>Aucune identité</strong><span>Créez votre Quantic ID ou associez une Quantic Hardware Key.</span>";
  createNote.textContent="Un nouveau coffre USB exige une phrase secrète indépendante ; la clé Hardware conserve sa clé privée dans un composant sécurisé.";
  createForm.hidden=false;
}

async function refresh(){
  if(!window.IdentityVault)return;
  try{render(await window.IdentityVault.status())}
  catch(error){statusBox.innerHTML="<strong>Erreur</strong><span>"+escapeHtml(humanError(error))+"</span>"}
}

loadVaultButton.addEventListener("click",async()=>{
  if(!window.IdentityVault)return;
  try{render(await window.IdentityVault.loadFile())}
  catch(error){alert(humanError(error))}
});

createForm.addEventListener("submit",async event=>{
  event.preventDefault();
  if(!window.IdentityVault)return;
  const data=new FormData(createForm);
  try{
    const passphrase=String(data.get("usbPassphrase")||"");
    if(lastStatus?.vaultMode==="portable"&&passphrase!==String(data.get("usbPassphraseConfirm")||""))
      throw Error("Les deux phrases secrètes ne correspondent pas.");
    const result=await window.IdentityVault.create({label:data.get("label"),profile:basicProfileFromCreate(),usbPassphrase:passphrase});
    render(result);
    createForm.reset();
  }catch(error){alert(humanError(error))}
});

unlockButton.addEventListener("click",async()=>{
  if(!window.IdentityVault)return;
  try{
    if(lastStatus?.hardwareMode){
      const unlocked=await window.QuanticHardware.unlock(lastStatus.hardwareDeviceId);
      render(await window.IdentityVault.unlockHardware(unlocked));
    }else{
      render(await window.IdentityVault.unlock({usbPassphrase:unlockPassphrase.value}));
      unlockPassphrase.value="";
    }
  }catch(error){
    statusBox.dataset.state="error";
    statusBox.innerHTML="<strong>Déverrouillage impossible</strong><span>"+escapeHtml(humanError(error))+"</span>";
  }
});

upgradeForm.addEventListener("submit",async event=>{
  event.preventDefault();
  if(!window.IdentityVault)return;
  const data=new FormData(upgradeForm);
  const phrase=String(data.get("usbPassphrase")||"");
  if(phrase!==String(data.get("usbPassphraseConfirm")||"")){alert("Les deux phrases secrètes ne correspondent pas.");return}
  try{
    const result=await window.IdentityVault.migrateUsb({usbPassphrase:phrase});
    upgradeForm.reset();
    render(result);
    alert("Coffre migré sans changer le Quantic ID. Conservez votre phrase secrète hors de la clé USB. Révoquez l’ancienne clé si une copie a déjà pu être volée.");
  }catch(error){alert(humanError(error))}
});

profileForm.addEventListener("submit",async event=>{
  event.preventDefault();
  if(!window.IdentityVault)return;
  try{
    let hardwareVaultKey="";
    if(lastStatus?.hardwareMode){
      const unlocked=await window.QuanticHardware.unlock(lastStatus.hardwareDeviceId);
      hardwareVaultKey=unlocked.vaultKey;
    }
    const result=await window.IdentityVault.updateProfile(profileFromForm(profileForm),hardwareVaultKey,profilePassphrase.value);
    profilePassphrase.value="";
    render(result);
  }catch(error){alert(humanError(error))}
});

hardwarePair.addEventListener("click",async()=>{
  if(!window.QuanticHardware)return;
  try{
    hardwareText("Recherche de la Quantic Hardware Key…","checking");
    pairedHardware=await window.QuanticHardware.pair();
    hardwareText("Clé détectée · "+pairedHardware.deviceId,"ready");
    hardwareCreate.disabled=false;
    if(lastStatus?.hardwareMode)await refresh();
  }catch(error){
    pairedHardware=null;
    hardwareCreate.disabled=true;
    hardwareText(humanError(error),"error");
  }
});

hardwareCreate.addEventListener("click",async()=>{
  if(!window.IdentityVault||!window.QuanticHardware)return;
  try{
    if(!pairedHardware)pairedHardware=await window.QuanticHardware.pair();
    const warning="Une identité Hardware utilise une nouvelle clé cryptographique non exportable. Votre coffre actuel sera sauvegardé, mais le Quantic ID changera. Continuer ?";
    if(!confirm(warning))return;
    hardwareText("Création de la clé privée dans le composant sécurisé…","checking");
    const provision=await window.QuanticHardware.provision();
    const profile=lastStatus?.identityAvailable?profileFromForm(profileForm):basicProfileFromCreate();
    const label=lastStatus?.label||String(new FormData(createForm).get("label")||"Mon identité Quantic Hardware");
    const result=await window.IdentityVault.createHardware({...provision,label,profile});
    pairedHardware={deviceId:provision.deviceId};
    render(result);
    hardwareText("Quantic Hardware actif · clé privée non exportable.","ready");
  }catch(error){
    hardwareText(humanError(error),"error");
  }
});

photoInput.addEventListener("change",()=>{
  const file=photoInput.files?.[0];
  if(!file)return;
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)){
    alert("Formats acceptés : PNG, JPEG ou WebP.");
    photoInput.value="";
    return;
  }
  if(file.size>2*1024*1024){
    alert("La photo doit faire moins de 2 Mo.");
    photoInput.value="";
    return;
  }
  const reader=new FileReader();
  reader.onload=()=>setPhoto(String(reader.result||""));
  reader.onerror=()=>alert("Impossible de lire cette photo.");
  reader.readAsDataURL(file);
});

photoRemove.addEventListener("click",()=>{photoInput.value="";setPhoto("");});
lockButton.addEventListener("click",async()=>{if(window.IdentityVault)render(await window.IdentityVault.lock());});
revealButton.addEventListener("click",()=>{if(window.IdentityVault)window.IdentityVault.revealLocation();});

if(window.IdentityVault){
  window.IdentityVault.onHardwareSignRequest(async request=>{
    try{
      const signature=await window.QuanticHardware.sign(request.payload,request.deviceId);
      window.IdentityVault.respondHardwareSign({id:request.id,deviceId:request.deviceId,signature});
    }catch(error){
      window.IdentityVault.respondHardwareSign({id:request.id,deviceId:request.deviceId,error:String(error?.message||error)});
    }
  });

  window.addEventListener("quantic-hardware-disconnect",async()=>{
    pairedHardware=null;
    hardwareCreate.disabled=true;
    try{render(await window.IdentityVault.hardwareDisconnected(lastStatus?.hardwareDeviceId||""))}catch{}
    hardwareText("Clé Hardware retirée · identité verrouillée.","error");
  });

  async function hardwarePresenceCheck(){
    if(hardwareProbeBusy||!lastStatus?.hardwareMode||!lastStatus?.identityAvailable)return;
    hardwareProbeBusy=true;
    try{
      pairedHardware=await window.QuanticHardware.reconnect(lastStatus.hardwareDeviceId);
    }catch{
      pairedHardware=null;
      try{render(await window.IdentityVault.hardwareDisconnected(lastStatus.hardwareDeviceId))}catch{}
    }finally{hardwareProbeBusy=false}
  }

  refresh();
  setInterval(refresh,1500);
  setInterval(hardwarePresenceCheck,4000);
}else if(previewBar){
  // Mode aperçu navigateur uniquement (jamais actif dans l'exécutable Electron)
  const PREVIEW_STATES={
    ready:{
      appVersion:"0.4.3",vaultMode:"pc",vaultExists:true,identityAvailable:true,
      label:"Identité de démonstration",keyId:"qid_apercu_local_8f92a4c1e7b0",
      vaultPath:"C:\\Users\\…\\AppData\\Roaming\\quantic-identity-vault\\identity-vault.json",
      profile:{firstName:"Valentin",lastName:"HERN",organization:"Quantic Sillage",country:"France"}
    },
    locked:{
      appVersion:"0.4.3",vaultMode:"pc",vaultExists:true,identityAvailable:false,
      vaultPath:"C:\\Users\\…\\AppData\\Roaming\\quantic-identity-vault\\identity-vault.json"
    },
    portable:{
      appVersion:"0.4.3",vaultMode:"portable",vaultExists:true,identityAvailable:true,
      usbTwoFactorEnabled:true,usbPresenceAvailable:true,
      label:"Coffre USB 2FA",keyId:"qid_usb_portable_4c10e9a2d5f3",
      vaultPath:"E:\\QuanticIdentityVault\\identity-vault.json",
      profile:{firstName:"Valentin",lastName:"HERN",organization:"Quantic Sillage",country:"France"}
    },
    empty:{
      appVersion:"0.4.3",vaultMode:"pc",vaultExists:false,identityAvailable:false,
      vaultPath:"C:\\Users\\…\\AppData\\Roaming\\quantic-identity-vault\\identity-vault.json"
    }
  };
  previewBar.hidden=false;
  const applyPreview=(k)=>{
    $$("[data-preview-state]").forEach(b=>b.classList.toggle("active",b.dataset.previewState===k));
    render(PREVIEW_STATES[k]||PREVIEW_STATES.ready);
  };
  previewBar.addEventListener("click",e=>{
    const b=e.target.closest("[data-preview-state]");
    if(b)applyPreview(b.dataset.previewState);
  });
  applyPreview("ready");
}
