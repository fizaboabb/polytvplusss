/* Poly TV+ — lógica original extraída do HTML. Mantida em script clássico para preservar escopo e compatibilidade. */

/* =========================
   CONFIG + PROTEÇÃO DE REQUISIÇÕES
========================= */
function storageGet(key){
    try { return localStorage.getItem(key); } catch (_) { return null; }
}
function storageSet(key, value){
    try { localStorage.setItem(key, value); return true; } catch (_) { return false; }
}
function storageRemove(key){
    try { localStorage.removeItem(key); return true; } catch (_) { return false; }
}

let TMDB_KEY = storageGet("poly_tmdb_key") || "";
const TMDB_CACHE_TTL = 5 * 60 * 1000;
const TMDB_SEARCH_CACHE_TTL = 45 * 1000;
const TMDB_CACHE_LIMIT = 80;
const tmdbMemoryCache = new Map();
const tmdbPendingRequests = new Map();

function criarRespostaJSON(data, status = 200){
    return new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json; charset=utf-8" }
    });
}

async function tmdbFetch(url, options = {}){
    const method = String(options.method || "GET").toUpperCase();
    if(method !== "GET" || typeof url !== "string" || !url.startsWith(`${TMDB_URL}/`)){
        throw new Error("Requisição bloqueada: destino não permitido.");
    }

    const agora = Date.now();
    const cached = tmdbMemoryCache.get(url);
    if(cached && cached.expiresAt > agora){
        tmdbMemoryCache.delete(url);
        tmdbMemoryCache.set(url, cached);
        return criarRespostaJSON(cached.data, cached.status);
    }
    if(cached) tmdbMemoryCache.delete(url);

    if(tmdbPendingRequests.has(url)){
        const resultado = await tmdbPendingRequests.get(url);
        return criarRespostaJSON(resultado.data, resultado.status);
    }

    const requisicao = (async () => {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 12000);
        try{
            const response = await fetch(url, {
                method: "GET",
                signal: controller.signal,
                credentials: "omit",
                cache: "default",
                referrerPolicy: "no-referrer",
                headers: { "Accept": "application/json" }
            });
            const data = await response.json();
            if(!response.ok){
                const error = new Error(data?.status_message || `TMDB respondeu com status ${response.status}.`);
                error.status = response.status;
                throw error;
            }
            const ttl = url.includes("/search/") ? TMDB_SEARCH_CACHE_TTL : TMDB_CACHE_TTL;
            tmdbMemoryCache.set(url, { data, status: response.status, expiresAt: Date.now() + ttl });
            while(tmdbMemoryCache.size > TMDB_CACHE_LIMIT){
                tmdbMemoryCache.delete(tmdbMemoryCache.keys().next().value);
            }
            return { data, status: response.status };
        }finally{
            window.clearTimeout(timeout);
        }
    })();

    tmdbPendingRequests.set(url, requisicao);
    try{
        const resultado = await requisicao;
        return criarRespostaJSON(resultado.data, resultado.status);
    }finally{
        tmdbPendingRequests.delete(url);
    }
}

function abrirModalChaveTMDB(){
    const modal = document.getElementById("tmdbKeyModal");
    const input = document.getElementById("tmdbKeyInput");
    const cancel = document.getElementById("tmdbKeyCancel");
    if(!modal || !input) return;
    input.value = TMDB_KEY || "";
    if(cancel) cancel.hidden = !/^[a-f0-9]{32}$/i.test(TMDB_KEY);
    modal.hidden = false;
    modal.classList.add("active");
    document.body.classList.add("key-modal-open");
    window.setTimeout(() => input.focus(), 50);
}

function fecharModalChaveTMDB(){
    const modal = document.getElementById("tmdbKeyModal");
    if(!modal || !/^[a-f0-9]{32}$/i.test(TMDB_KEY)) return;
    modal.classList.remove("active");
    modal.hidden = true;
    document.body.classList.remove("key-modal-open");
}

function configurarChaveTMDB(solicitar = false){
    if(!solicitar && /^[a-f0-9]{32}$/i.test(TMDB_KEY)) return true;
    if(solicitar || !/^[a-f0-9]{32}$/i.test(TMDB_KEY)) abrirModalChaveTMDB();
    return false;
}

function escapeHTML(value){
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;", "'":"&#39;"
    }[char]));
}


function lerJSONLocal(chave, padrao){
    try{
        const valor = storageGet(chave);
        if(!valor) return padrao;
        const dado = JSON.parse(valor);
        return dado ?? padrao;
    }catch(_){ return padrao; }
}

function imagemTMDB(path, tamanho = "w342"){
    if(typeof path !== "string" || !/^\/[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png|webp)$/i.test(path) || path.includes("..")) return "";
    return `https://image.tmdb.org/t/p/${tamanho}${path}`;
}

function idNumerico(value){
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function numeroSeguro(value, minimo = 0, maximo = 9999){
    const n = Number(value);
    return Number.isSafeInteger(n) && n >= minimo && n <= maximo ? n : null;
}

const TMDB_URL = "https://api.themoviedb.org/3";

/* =========================
   ELEMENTOS
========================= */
const detailsLeftTitle = document.getElementById("detailsLeftTitle");
const movieDetailsBox = document.getElementById("movieDetailsBox");
const seriesEpisodesBox = document.getElementById("seriesEpisodesBox");
const seasonSelect = document.getElementById("seasonSelect");
const episodesList = document.getElementById("episodesList");
const episodesProgress = document.getElementById("episodesProgress");
const player = document.getElementById("player");
const movieFrame = document.getElementById("movieFrame");
const modalTitle = document.getElementById("modalTitle");

const homeContent = document.getElementById("homeContent");
const searchPage = document.getElementById("searchPage");
const profilePage = document.getElementById("profilePage");
const detailsPage = document.getElementById("detailsPage");

const categoryPage = document.getElementById("categoryPage");
const categoryResults = document.getElementById("categoryResults");
const categoryPageTitle = document.getElementById("categoryPageTitle");
const categorySubtitle = document.getElementById("categorySubtitle");
const backCategoryBtn = document.getElementById("backCategoryBtn");

const searchResults = document.getElementById("searchResults");
const searchPageTitle = document.getElementById("searchPageTitle");
const searchSubtitle = document.getElementById("searchSubtitle");
const backHomeBtn = document.getElementById("backHomeBtn");
const searchInput = document.getElementById("searchInput");
const toast = document.getElementById("toast");

const backFromDetailsBtn = document.getElementById("backFromDetailsBtn");
const backProfileBtn = document.getElementById("backProfileBtn");
const profileAvatar = document.getElementById("profileAvatar");
const profilePhotoInput = document.getElementById("profilePhotoInput");
const profilePhotoBtn = document.getElementById("profilePhotoBtn");
const removeProfilePhotoBtn = document.getElementById("removeProfilePhotoBtn");
const profileNameDisplay = document.getElementById("profileNameDisplay");
const profileNameInput = document.getElementById("profileNameInput");
const saveProfileBtn = document.getElementById("saveProfileBtn");
const profileListCount = document.getElementById("profileListCount");
const profileContinueCount = document.getElementById("profileContinueCount");
const profileHistoryCount = document.getElementById("profileHistoryCount");
const profileExploredCount = document.getElementById("profileExploredCount");
const profileRatings = document.getElementById("profileRatings");
const profileHistory = document.getElementById("profileHistory");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const profileRandomBtn = document.getElementById("profileRandomBtn");
const profileListBtn = document.getElementById("profileListBtn");
const profileContinueBtn = document.getElementById("profileContinueBtn");
const logoBtn = document.getElementById("logoBtn");

let heroItem = null;
let currentDetailsItem = null;
let currentPage = "home";
let previousPageBeforeDetails = "home"; // tela de origem dos detalhes
let previousScrollY = 0;
let detailsBackStack = [];
let navigationStack = [];
let activePlayback = null;
let searchTimer;
let searchRequestVersion = 0;
let searchItemsCache = [];
const searchFilters = { type: "all", genre: "all", year: "", sort: "relevance" };
const searchGenres = { 28:"Ação",12:"Aventura",16:"Animação",35:"Comédia",80:"Crime",99:"Documentário",18:"Drama",10751:"Família",14:"Fantasia",36:"História",27:"Terror",10402:"Música",9648:"Mistério",10749:"Romance",878:"Ficção científica",10770:"TV",53:"Thriller",10752:"Guerra",37:"Faroeste",10759:"Ação e aventura",10762:"Infantil",10763:"Notícias",10764:"Reality",10765:"Sci-fi e fantasia",10766:"Novela",10767:"Talk",10768:"Guerra e política" };

let currentCategory = null;
let currentCategoryPage = 1;
let isCategoryLoading = false;
let hasMoreCategoryItems = true;

/* =========================
   UTIL
========================= */
function showToast(message){
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(window.toastTimer);
    window.toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2500);
}

function getTipo(item){
    return item.media_type || item.tipo || (item.name ? "tv" : "movie");
}

function getTitulo(item){
    return item.title || item.name || "Sem título";
}

function getAno(item){
    const data = item.release_date || item.first_air_date || "";
    return data ? data.slice(0,4) : "----";
}

function getNota(item){
    return Number(item.vote_average || 0).toFixed(1);
}

function normalizarItem(item){
    if(!item) return null;
    return {
        ...item,
        media_type: getTipo(item)
    };
}

function getImage(item){
    return item.backdrop_path || item.poster_path || null;
}

/* =========================
   MEU ESPAÇO
========================= */
function getProfileName(){
    return (storageGet("poly_profile_name") || "").trim();
}

function getProfileInitials(name){
    const clean = (name || "Meu perfil").trim();
    if(!clean) return "EU";
    const parts = clean.split(/\s+/).filter(Boolean);
    if(parts.length === 1) return parts[0].slice(0,2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getPersonalRatings(){
    const data = lerJSONLocal("poly_personal_ratings", {});
    return data && typeof data === "object" ? data : {};
}

function savePersonalRatings(ratings){
    storageSet("poly_personal_ratings", JSON.stringify(ratings));
}

function getPersonalRating(item){
    item = normalizarItem(item);
    if(!item || !item.id) return 0;

    const saved = getPersonalRatings()[`${getTipo(item)}:${item.id}`];

    // A avaliação nova é salva como objeto; versões antigas podem ter salvo só o número.
    const rating = saved && typeof saved === "object"
        ? Number(saved.rating || 0)
        : Number(saved || 0);

    return Number.isFinite(rating) ? Math.max(0, Math.min(5, rating)) : 0;
}

function setPersonalRating(item, rating){
    item = normalizarItem(item);
    if(!item || !item.id) return;
    const ratings = getPersonalRatings();
    const key = `${getTipo(item)}:${item.id}`;
    if(rating === 0) delete ratings[key];
    else ratings[key] = {
        rating, id:item.id, title:item.title||null, name:item.name||null,
        overview:item.overview||"", poster_path:item.poster_path||null,
        backdrop_path:item.backdrop_path||null, media_type:getTipo(item),
        vote_average:item.vote_average||0, release_date:item.release_date||"",
        first_air_date:item.first_air_date||"", updatedAt:Date.now()
    };
    savePersonalRatings(ratings);
    carregarRecomendados();
    renderDetailsRating(item);
    renderProfileRatings();
}

function renderDetailsRating(item){
    const box = document.getElementById("personalRating");
    const toggle = document.getElementById("personalRatingToggle");
    const stars = document.getElementById("personalRatingStars");
    const note = document.getElementById("personalRatingNote");
    if(!box || !toggle || !stars || !note) return;
    const current = getPersonalRating(item);
    box.classList.remove("is-open");
    toggle.textContent = current ? `⭐ ${current}/5` : "♡ Avaliar";
    toggle.onclick = () => box.classList.toggle("is-open");
    stars.innerHTML = "";
    for(let i=1;i<=5;i++){
        const btn=document.createElement("button");
        btn.type="button"; btn.className=`personal-rating-star ${i<=current?"active":""}`;
        btn.textContent="★"; btn.title=`Avaliar com ${i} estrela${i>1?"s":""}`;
        btn.addEventListener("click",()=>setPersonalRating(item, current===i ? 0 : i));
        stars.appendChild(btn);
    }
    note.textContent=current ? `Sua nota: ${current}/5` : "";
}

function renderProfileRatings(){
    if(!profileRatings) return;
    const limiteAvaliacoes = window.innerWidth <= 700 ? 6 : 5;
    const savedRatings = getPersonalRatings();
    const fontes=[...getMinhaLista(),...getContinueWatching(),...getProfileHistory()];
    const ratings=[];
    const entries=Array.isArray(savedRatings)?savedRatings.map((v,i)=>[String(i),v]):Object.entries(savedRatings||{});
    entries.forEach(([key,saved])=>{
        if(saved==null) return;
        let rating=0,updatedAt=0,item=null;
        if(typeof saved==='object'){
            rating=Number(saved.rating ?? saved.nota ?? saved.stars ?? 0);
            updatedAt=Number(saved.updatedAt||saved.updated_at||saved.timestamp||0);
            if(saved.id) item=normalizarItem({...saved});
        }else rating=Number(saved);
        const parts=String(key).split(':');
        const tipoKey=parts[0]==='tv'||parts[0]==='series'?'tv':'movie';
        const idKey=parts.length>1?parts[1]:parts[0];
        if(!item && /^\d+$/.test(String(idKey))){
            const encontrado=fontes.find(i=>String(i.id)===String(idKey)&&getTipo(i)===tipoKey);
            item=normalizarItem(encontrado||{id:Number(idKey),media_type:tipoKey});
        }
        if(item&&item.id){
            const encontrado=fontes.find(i=>String(i.id)===String(item.id)&&getTipo(i)===getTipo(item));
            if(encontrado) item=normalizarItem({...encontrado,...item});
        }
        if(item&&item.id&&Number.isFinite(rating)&&rating>=1&&rating<=5) ratings.push({item,rating,updatedAt});
    });
    ratings.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    profileRatings.innerHTML='';
    if(!ratings.length){
        profileRatings.innerHTML='<div class="profile-empty">Você ainda não avaliou nenhum filme ou série.</div>';
        return;
    }
    ratings.slice(0,limiteAvaliacoes).forEach(({item,rating})=>{
        const card=document.createElement('div');
        card.className='profile-rating-card';
        const image=item.poster_path||item.backdrop_path||null;
        const estrelas='★'.repeat(rating)+'☆'.repeat(5-rating);
        card.innerHTML=`${image?`<img src="${escapeHTML(imagemTMDB(image))}" alt="${escapeHTML(getTitulo(item))}" loading="lazy" decoding="async">`:''}<div class="profile-rating-info"><div class="profile-rating-title">${escapeHTML(getTitulo(item))}</div><div class="profile-rating-meta">${estrelas}</div></div><button class="profile-rating-remove" title="Remover avaliação" type="button">×</button>`;
        card.addEventListener('click',()=>abrirDetalhes(item));
        card.querySelector('.profile-rating-remove').addEventListener('click',e=>{e.stopPropagation();setPersonalRating(item,0);showToast('Avaliação removida.');});
        profileRatings.appendChild(card);
    });
}
function getProfileHistory(){
    const data = lerJSONLocal("poly_history", []);
    return Array.isArray(data) ? data : [];
}

function saveProfileHistory(list){
    storageSet("poly_history", JSON.stringify(list.slice(0,20)));
}

function registrarHistorico(item){
    item = normalizarItem(item);
    if(!item || !item.id) return;
    const tipo = getTipo(item);
    const continuarSalvo = getContinueWatching().find(i => String(i.id) === String(item.id) && getTipo(i) === tipo);
    const registro = {
        id:item.id,title:item.title||null,name:item.name||null,
        overview:item.overview||"",poster_path:item.poster_path||null,
        backdrop_path:item.backdrop_path||null,media_type:tipo,
        vote_average:item.vote_average||0,release_date:item.release_date||"",
        first_air_date:item.first_air_date||"",
        season:item.season ?? continuarSalvo?.season ?? null,
        episode:item.episode ?? continuarSalvo?.episode ?? null,
        watchedLabel:continuarSalvo?.watchedLabel || null,
        updatedAt:Date.now()
    };
    const lista = getProfileHistory().filter(i => !(String(i.id) === String(registro.id) && getTipo(i) === tipo));
    lista.unshift(registro);
    saveProfileHistory(lista);
    carregarRecomendados();
    if(currentPage === "profile") renderMeuEspaco();
}

function renderProfileHistory(){
    if(!profileHistory) return;
    const limiteHistorico = window.innerWidth <= 700 ? 6 : 5;
    const lista = getProfileHistory().slice(0,limiteHistorico);
    profileHistory.innerHTML = "";
    if(!lista.length){
        profileHistory.innerHTML = `<div class="profile-empty" style="grid-column:1/-1;">Você ainda não abriu nenhum título. Explore a Home e o histórico aparecerá aqui.</div>`;
        return;
    }
    lista.forEach(item => {
        const card = document.createElement("div");
        card.className = "profile-history-card";
        const image = item.poster_path || item.backdrop_path;
        card.innerHTML = `
            <img src="${escapeHTML(imagemTMDB(image))}" alt="${escapeHTML(getTitulo(item))}" loading="lazy" decoding="async">
            <div class="profile-history-info">
                <div class="profile-history-title">${escapeHTML(getTitulo(item))}</div>
                <div class="profile-history-meta">${getTipo(item)==="tv" ? "Série" : "Filme"} • ${escapeHTML(getAno(item))}</div>
            </div>`;
        card.addEventListener("click", () => abrirHistorico(item));
        profileHistory.appendChild(card);
    });
}

function abrirHistorico(item){
    item = normalizarItem(item);
    if(!item || !item.id) return;
    const tipo = getTipo(item);
    const continuar = getContinueWatching().find(i => String(i.id) === String(item.id) && getTipo(i) === tipo);
    if(tipo === "tv"){
        const season = item.season ?? continuar?.season ?? null;
        const episode = item.episode ?? continuar?.episode ?? null;
        if(season && episode) item = normalizarItem({...item,season,episode});
    }
    abrirConteudo(item);
}

function getProfilePhoto(){
    return storageGet("poly_profile_photo") || "";
}

function renderProfilePhoto(){
    if(!profileAvatar) return;
    const foto = getProfilePhoto();
    if(foto && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(foto) && foto.length < 1200000){
        const avatarImg = document.createElement("img");
        avatarImg.src = foto;
        avatarImg.alt = "Foto de perfil";
        profileAvatar.replaceChildren(avatarImg);
        if(removeProfilePhotoBtn) removeProfilePhotoBtn.hidden = false;
    }else{
        const nome = (storageGet("poly_profile_name") || "Meu perfil").trim();
        const iniciais = nome.split(/\s+/).filter(Boolean).slice(0,2).map(p => p[0]).join("").toUpperCase() || "EU";
        profileAvatar.textContent = iniciais;
        if(removeProfilePhotoBtn) removeProfilePhotoBtn.hidden = true;
    }
}

function prepararFotoPerfil(file){
    if(!file || !["image/jpeg","image/png","image/webp"].includes(file.type)){
        showToast("Use uma imagem JPG, PNG ou WebP.");
        return;
    }
    if(file.size > 5 * 1024 * 1024){
        showToast("A imagem deve ter no máximo 5 MB.");
        return;
    }
    const reader = new FileReader();
    reader.onload = () => {
        const img = new Image();
        img.onload = () => {
            if(!img.naturalWidth || !img.naturalHeight || img.naturalWidth > 8000 || img.naturalHeight > 8000 || img.naturalWidth * img.naturalHeight > 40000000){
                showToast("Essa imagem tem dimensões muito grandes. Escolha outra foto.");
                return;
            }
            const tamanho = 500;
            const escala = Math.min(1, tamanho / Math.max(img.naturalWidth, img.naturalHeight));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const foto = canvas.toDataURL("image/jpeg", .82);
            try{
                if(!storageSet("poly_profile_photo", foto)) throw new Error("Armazenamento indisponível");
                renderProfilePhoto();
                showToast("Foto de perfil atualizada.");
            }catch(e){
                showToast("Não foi possível salvar esta foto. Tente uma imagem menor.");
            }
        };
        img.src = reader.result;
    };
    reader.readAsDataURL(file);
}

function renderMeuEspaco(){
    const name = getProfileName();
    profileNameDisplay.textContent = name || "Meu perfil";
    profileNameInput.value = name;
    renderProfilePhoto();

    const lista = getMinhaLista();
    const continuar = getContinueWatching();
    const historico = getProfileHistory();
    const explorados = new Set([...lista,...continuar,...historico].map(i => `${getTipo(i)}:${i.id}`));

    profileListCount.textContent = lista.length;
    profileContinueCount.textContent = continuar.length;
    profileHistoryCount.textContent = historico.length;
    profileExploredCount.textContent = explorados.size;
    renderProfileHistory();
    renderProfileRatings();
}

function abrirMeuEspaco(){
    if(currentPage !== "profile" && currentPage !== "details") navigationStack.push({page:currentPage, scrollY:window.scrollY});
    currentPage = "profile";
    homeContent.classList.add("hidden");
    searchPage.classList.add("hidden");
    profilePage.classList.add("hidden");
    detailsPage.classList.add("hidden");
    categoryPage.classList.add("hidden");
    profilePage.classList.remove("hidden");
    renderMeuEspaco();
    window.scrollTo({top:0,behavior:"smooth"});
}

/* =========================
   TROCA DE TELAS
========================= */
function mostrarHome(){
    currentPage = "home";
    homeContent.classList.remove("hidden");
    searchPage.classList.add("hidden");
    profilePage.classList.add("hidden");
    detailsPage.classList.add("hidden");
    categoryPage.classList.add("hidden");
    window.scrollTo({ top:0, behavior:"smooth" });
}

function abrirTelaBusca(){
    if(currentPage !== "search" && currentPage !== "details") navigationStack.push({page:currentPage, scrollY:window.scrollY});
    currentPage = "search";
    homeContent.classList.add("hidden");
    profilePage.classList.add("hidden");
    detailsPage.classList.add("hidden");
    categoryPage.classList.add("hidden");
    searchPage.classList.remove("hidden");
    window.scrollTo({ top:0, behavior:"smooth" });
}

function abrirTelaCategoria(){
    if(currentPage !== "category" && currentPage !== "details") navigationStack.push({page:currentPage, scrollY:window.scrollY});
    currentPage = "category";
    homeContent.classList.add("hidden");
    searchPage.classList.add("hidden");
    profilePage.classList.add("hidden");
    detailsPage.classList.add("hidden");
    categoryPage.classList.remove("hidden");
    window.scrollTo({ top:0, behavior:"smooth" });
}

function voltarParaPaginaAnterior(){
    const anterior = navigationStack.pop();
    if(!anterior){ mostrarHome(); return; }
    currentPage = anterior.page;
    homeContent.classList.toggle("hidden", currentPage !== "home");
    searchPage.classList.toggle("hidden", currentPage !== "search");
    profilePage.classList.toggle("hidden", currentPage !== "profile");
    categoryPage.classList.toggle("hidden", currentPage !== "category");
    detailsPage.classList.add("hidden");
    window.scrollTo({top:anterior.scrollY || 0, behavior:"auto"});
}

function voltarParaHome(){
    navigationStack = [];
    searchInput.value = "";
    searchResults.innerHTML = "";
    mostrarHome();
}

function voltarDaTelaDetalhes(){
    if(detailsBackStack.length){
        const anterior = detailsBackStack.pop();
        currentDetailsItem = null;
        abrirDetalhes(anterior, {fromBack:true});
        return;
    }
    detailsPage.classList.add("hidden");

    if(previousPageBeforeDetails === "search"){
        currentPage = "search";
        homeContent.classList.add("hidden");
        searchPage.classList.remove("hidden");
        profilePage.classList.add("hidden");
        categoryPage.classList.add("hidden");
        window.scrollTo({ top:previousScrollY, behavior:"auto" });
        return;
    }

    if(previousPageBeforeDetails === "profile"){
        currentPage = "profile";
        homeContent.classList.add("hidden");
        searchPage.classList.add("hidden");
        categoryPage.classList.add("hidden");
        profilePage.classList.remove("hidden");
        window.scrollTo({top:previousScrollY, behavior:"auto"});
        return;
    }

    if(previousPageBeforeDetails === "category"){
        currentPage = "category";
        homeContent.classList.add("hidden");
        searchPage.classList.add("hidden");
        profilePage.classList.add("hidden");
        categoryPage.classList.remove("hidden");
        window.scrollTo({ top:previousScrollY, behavior:"auto" });
        return;
    }

    mostrarHome();
    window.scrollTo({top:previousScrollY, behavior:"auto"});
}

/* =========================
   PLAYER
========================= */
function prepararSessaoReproducao(item, extra = {}){
    item = normalizarItem(item);
    const tipo = getTipo(item);
    activePlayback = {
        id: idNumerico(item.id),
        media_type: tipo,
        season: numeroSeguro(extra.season, 1, 100),
        episode: numeroSeguro(extra.episode, 1, 500),
        title: getTitulo(item)
    };
    const label = activePlayback.season && activePlayback.episode
        ? `T${activePlayback.season}E${activePlayback.episode}`
        : (tipo === "tv" ? "Série" : "Filme");
    const progressLabel = document.getElementById("playerProgressLabel");
    const markButton = document.getElementById("playerMarkWatched");
    if(progressLabel) progressLabel.textContent = tipo === "tv" && activePlayback.season && activePlayback.episode
        ? `Última reprodução: ${label}.`
        : `Você está assistindo: ${label}.`;
    if(markButton && tipo === "tv" && activePlayback.season && activePlayback.episode){
        const jaAssistido = isEpisodeWatched(activePlayback.id, activePlayback.season, activePlayback.episode);
        markButton.textContent = jaAssistido ? "✓ Episódio já salvo como assistido" : "✓ Salvar episódio como assistido";
    }
    if(markButton){
        markButton.hidden = tipo !== "tv" || !activePlayback.season || !activePlayback.episode;
        if(tipo !== "tv" || !activePlayback.season || !activePlayback.episode){
            markButton.textContent = "✓ Salvar episódio como assistido";
        }
    }
}

function carregarFonteNoPlayer(url){
    if(!movieFrame || typeof url !== "string" || !url) return;
    // Mantém a mesma fonte do computador e ajusta permissões/carregamento para navegadores móveis.
    movieFrame.referrerPolicy = "strict-origin-when-cross-origin";
    movieFrame.setAttribute("allow", "autoplay; encrypted-media; fullscreen; picture-in-picture");
    movieFrame.setAttribute("allowfullscreen", "");
    movieFrame.setAttribute("webkitallowfullscreen", "");
    movieFrame.loading = "eager";
    movieFrame.src = url;
}

function abrirConteudo(item){
    if(!item) return;
    item = normalizarItem(item);
    const safeId = idNumerico(item.id);
    if(!safeId) return;
    item.id = safeId;
    const tipo = getTipo(item);
    const titulo = getTitulo(item);
    const season = numeroSeguro(item.season, 1, 100);
    const episode = numeroSeguro(item.episode, 1, 500);
    prepararSessaoReproducao(item, {season, episode});
    if(tipo === "tv" && season && episode){
        salvarUltimaReproducao(item, season, episode);
        modalTitle.textContent = `${titulo} • T${season}E${episode}`;
        carregarFonteNoPlayer(`https://myembed.biz/serie/${safeId}/${season}/${episode}`);
        salvarContinuarAssistindo(item,{season,episode,watchedLabel:`Continuar T${season}E${episode}`});
    }else if(tipo === "tv"){
        modalTitle.textContent = titulo;
        carregarFonteNoPlayer(`https://myembed.biz/serie/${safeId}`);
        salvarContinuarAssistindo(item,{watchedLabel:"Continuar série"});
    }else{
        modalTitle.textContent = titulo;
        carregarFonteNoPlayer(`https://myembed.biz/filme/${safeId}`);
        salvarContinuarAssistindo(item,{watchedLabel:"Continuar filme"});
    }
    registrarHistorico(item);
    player.classList.add("active");
}

function abrirTrailerNoModal(youtubeKey, titulo = "Trailer"){
    activePlayback = null;
    const progressLabel = document.getElementById("playerProgressLabel");
    const markButton = document.getElementById("playerMarkWatched");
    if(progressLabel) progressLabel.textContent = "Prévia do trailer.";
    if(markButton) markButton.hidden = true;
    if(typeof youtubeKey !== "string" || !/^[A-Za-z0-9_-]{6,20}$/.test(youtubeKey)) return;
    modalTitle.textContent = titulo;
    carregarFonteNoPlayer(`https://www.youtube.com/embed/${youtubeKey}?autoplay=1`);
    player.classList.add("active");
}

function closeVideo(){
    player.classList.remove("active");
    movieFrame.src = "";
    activePlayback = null;
}

const closeVideoBtn = document.getElementById("closeVideoBtn");
if(closeVideoBtn) closeVideoBtn.addEventListener("click", closeVideo);
const playerBackBtn = document.getElementById("playerBackBtn");
if(playerBackBtn) playerBackBtn.addEventListener("click", closeVideo);
const playerMarkWatched = document.getElementById("playerMarkWatched");
if(playerMarkWatched) playerMarkWatched.addEventListener("click", () => {
    if(!activePlayback || activePlayback.media_type !== "tv" || !activePlayback.season || !activePlayback.episode) return;
    marcarEpisodeWatched(activePlayback.id, activePlayback.season, activePlayback.episode);
    playerMarkWatched.textContent = "✓ Episódio marcado";
    showToast(`T${activePlayback.season}E${activePlayback.episode} marcado como assistido.`);
    if(currentDetailsItem && Number(currentDetailsItem.id) === activePlayback.id){
        const total = document.querySelectorAll(".episode-card").length || 0;
        updateEpisodesProgress(activePlayback.id, activePlayback.season, total);
        document.querySelectorAll(".episode-card").forEach(card => {
            const title = card.querySelector(".episode-title")?.textContent || "";
            if(title.startsWith(`E${activePlayback.episode} •`)){
                const check = card.querySelector(".episode-check-btn");
                if(check){ check.classList.add("active"); check.textContent = "✓ Assistido"; }
            }
        });
    }
});

player.addEventListener("click", (e) => {
    if(e.target === player) closeVideo();
});

document.addEventListener("keydown", (e) => {
    if(e.key === "Escape") closeVideo();
});

/* =========================
   MINHA LISTA
========================= */
function getMinhaLista(){
    const data = lerJSONLocal("poly_minha_lista", []); return Array.isArray(data) ? data : [];
}

function salvarMinhaLista(lista){
    storageSet("poly_minha_lista", JSON.stringify(lista));
}

function estaNaLista(item){
    const lista = getMinhaLista();
    const tipo = getTipo(item);
    return lista.some(i => i.id === item.id && getTipo(i) === tipo);
}

function toggleMinhaLista(item){
    if(estaNaLista(item)){
        removerDaLista(item, true);
    }else{
        adicionarMinhaLista(item, true);
    }
}

function adicionarMinhaLista(item, silentRefresh = false){
    item = normalizarItem(item);
    const lista = getMinhaLista();
    const tipo = getTipo(item);

    const existe = lista.some(i => i.id === item.id && getTipo(i) === tipo);
    if(existe){
        showToast("Esse título já está na sua lista.");
        return;
    }

    lista.push({
        id: item.id,
        title: item.title || null,
        name: item.name || null,
        overview: item.overview || "",
        backdrop_path: item.backdrop_path || null,
        poster_path: item.poster_path || null,
        media_type: tipo,
        vote_average: item.vote_average || 0,
        release_date: item.release_date || "",
        first_air_date: item.first_air_date || ""
    });

    salvarMinhaLista(lista);
    renderMinhaLista();
    carregarRecomendados();
    atualizarBotoesDeListaNaTela();

    if(!silentRefresh) return;
    showToast("Adicionado à sua lista!");
}

function removerDaLista(item, silentRefresh = false){
    item = normalizarItem(item);
    let lista = getMinhaLista();
    const tipo = getTipo(item);

    lista = lista.filter(i => !(i.id === item.id && getTipo(i) === tipo));
    salvarMinhaLista(lista);
    renderMinhaLista();
    carregarRecomendados();
    atualizarBotoesDeListaNaTela();

    if(!silentRefresh) return;
    showToast("Removido da sua lista.");
}

function atualizarBotaoVisual(botao, item){
    if(!botao || !item) return;
    const inList = estaNaLista(item);

    if(botao.dataset.mode === "hero" || botao.dataset.mode === "details"){
        botao.textContent = inList ? "✓ Na Minha Lista" : "+ Minha Lista";
        botao.classList.toggle("btn-list-active", inList);
        return;
    }

    if(botao.classList.contains("search-list")){
        botao.textContent = inList ? "✓ Na Lista" : "+ Minha Lista";
        botao.classList.toggle("active", inList);
        return;
    }

    if(botao.classList.contains("icon-btn")){
        botao.innerHTML = inList ? "✓" : "+";
        botao.classList.toggle("in-list", inList);
    }
}

function atualizarBotoesDeListaNaTela(){
    document.querySelectorAll("[data-list-item]").forEach(btn => {
        try{
            const item = JSON.parse(btn.dataset.listItem);
            atualizarBotaoVisual(btn, item);
        }catch(err){}
    });

    if(heroItem){
        atualizarHeroListBtn();
    }

    if(currentDetailsItem){
        atualizarDetailsListBtn(currentDetailsItem);
    }
}

function renderMinhaLista(){
    const container = document.getElementById("minhaLista");
    const section = document.getElementById("minhaListaSec");
    const lista = getMinhaLista();

    container.innerHTML = "";

    // Se não houver nenhum filme/série, esconde a seção inteira
    if(lista.length === 0){
        section.classList.add("hidden");
        return;
    }

    // Se houver itens, mostra a seção
    section.classList.remove("hidden");

    lista.forEach(item => {
        const card = criarCard(item, () => abrirDetalhes(item), {
            showRemove:true
        });

        container.appendChild(card);
    });

    if(currentPage === "category" && currentCategory === "mylist"){
        renderMinhaListaCategoria();
    }

    if(currentPage === "profile") renderMeuEspaco();
}

/* =========================
   CONTINUAR ASSISTINDO
========================= */
function getContinueWatching(){
    const data = lerJSONLocal("poly_continue_watching", []); return Array.isArray(data) ? data : [];
}

function saveContinueWatching(list){
    storageSet("poly_continue_watching", JSON.stringify(list));
    if(currentPage === "profile") renderMeuEspaco();
}

function salvarContinuarAssistindo(item, extra = {}){
    item = normalizarItem(item);
    const list = getContinueWatching();
    const tipo = getTipo(item);

    const registro = {
        id: item.id,
        title: item.title || null,
        name: item.name || null,
        overview: item.overview || "",
        backdrop_path: item.backdrop_path || null,
        poster_path: item.poster_path || null,
        media_type: tipo,
        vote_average: item.vote_average || 0,
        release_date: item.release_date || "",
        first_air_date: item.first_air_date || "",
        updatedAt: Date.now(),

        // dados para retomar
        season: extra.season ?? null,
        episode: extra.episode ?? null,
        watchedLabel: extra.watchedLabel || null
    };

    const index = list.findIndex(i => i.id === item.id && getTipo(i) === tipo);

    if(index >= 0){
        list[index] = {
            ...list[index],
            ...registro
        };
    }else{
        list.unshift(registro);
    }

    // ordena do mais recente para o mais antigo
    list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    saveContinueWatching(list);
    carregarRecomendados();
    renderContinuarAssistindo();
}

function removerContinuarAssistindo(item){
    item = normalizarItem(item);
    const tipo = getTipo(item);

    const novaLista = getContinueWatching().filter(i => !(i.id === item.id && getTipo(i) === tipo));
    saveContinueWatching(novaLista);
    renderContinuarAssistindo();

    if(currentPage === "category" && currentCategory === "continue"){
        renderContinuarAssistindoCategoria();
    }
}

function getContinueLabel(item){
    if(getTipo(item) === "tv"){
        if(item.season && item.episode){
            return `Continuar T${item.season}E${item.episode}`;
        }
        return "Continuar assistindo";
    }

    return "Continuar filme";
}

function renderContinuarAssistindo(){
    const container = document.getElementById("continuarAssistindo");
    const section = document.getElementById("continuarSec");

    if(!container || !section) return;

    const lista = getContinueWatching();

    container.innerHTML = "";

    // Se não houver nada para continuar, esconde a seção inteira
    if(!lista.length){
        section.classList.add("hidden");
        return;
    }

    // Se houver itens, mostra a seção
    section.classList.remove("hidden");

    lista.forEach(item => {
        const card = criarCardContinuar(item);
        container.appendChild(card);
    });
}

function criarCardContinuar(item){
    item = normalizarItem(item);

    const imagePath = getImage(item);
    if(!imagePath) return document.createElement("div");

    const card = document.createElement("div");
    card.className = "card";

    const titulo = getTitulo(item);
    const tipo = getTipo(item) === "tv" ? "Série" : "Filme";
    const ano = getAno(item);
    const nota = getNota(item);
    const label = getContinueLabel(item);

    card.innerHTML = `
        <img src="${escapeHTML(imagemTMDB(imagePath))}" alt="${escapeHTML(titulo)}" loading="lazy" decoding="async">
        <div class="card-overlay"></div>

        <div class="card-actions">
            <button class="icon-btn remove-continue-btn" title="Remover">🗑</button>
        </div>

        <div class="card-content">
            <div class="card-title">${escapeHTML(titulo)}</div>
            <div class="card-meta">
                <span class="pill">${escapeHTML(tipo)}</span>
                <span class="pill">${escapeHTML(ano)}</span>
                <span class="pill">⭐ ${nota}</span>
                <span class="pill">${escapeHTML(label)}</span>
            </div>
        </div>
    `;

    // AGORA abre os detalhes em vez de abrir o player direto
    card.addEventListener("click", () => abrirDetalhes(item));

    card.querySelector(".remove-continue-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        removerContinuarAssistindo(item);
        showToast("Removido de Continuar Assistindo.");
    });

    return card;
}

function continuarAssistindoItem(item){
    item = normalizarItem(item);
    const safeId = idNumerico(item?.id);
    if(!safeId) return;
    item.id = safeId;

    if(getTipo(item) === "tv"){
        const season = numeroSeguro(item.season, 1, 100);
        const episode = numeroSeguro(item.episode, 1, 500);
        if(season && episode){
            prepararSessaoReproducao(item, {season, episode});
            salvarUltimaReproducao(item, season, episode);
            carregarFonteNoPlayer(`https://myembed.biz/serie/${item.id}/${season}/${episode}`);
            modalTitle.textContent = `${getTitulo(item)} • T${season}E${episode}`;
            player.classList.add("active");
            return;
        }

        prepararSessaoReproducao(item);
        carregarFonteNoPlayer(`https://myembed.biz/serie/${item.id}`);
        modalTitle.textContent = getTitulo(item);
        player.classList.add("active");
        return;
    }

    prepararSessaoReproducao(item);
    carregarFonteNoPlayer(`https://myembed.biz/filme/${item.id}`);
    modalTitle.textContent = getTitulo(item);
    player.classList.add("active");
}

function renderContinuarAssistindoCategoria(){
    const lista = getContinueWatching();
    categoryResults.innerHTML = "";

    if(!lista.length){
        categoryResults.innerHTML = `
            <div class="empty-state">
                <h3>Nada para continuar</h3>
                <p>Quando você começar a assistir algo, ele aparecerá aqui.</p>
            </div>
        `;
        return;
    }

    const grid = document.createElement("div");
    grid.className = "grid";

    lista.forEach(item => {
        const card = criarSearchCard(item);

        // adiciona um clique especial para continuar de onde parou
        card.addEventListener("dblclick", (e) => {
            e.preventDefault();
            continuarAssistindoItem(item);
        });

        grid.appendChild(card);
    });

    categoryResults.appendChild(grid);
}

/* =========================
   HERO
========================= */
function atualizarHeroListBtn(){
    const btn = document.getElementById("heroListBtn");
    if(!heroItem) return;
    atualizarBotaoVisual(btn, heroItem);
}

async function carregarHero(){
    try{
        const req = await tmdbFetch(`${TMDB_URL}/trending/all/week?api_key=${TMDB_KEY}&language=pt-BR`);
        const data = await req.json();

        const itensValidos = (data.results || []).filter(item => item.backdrop_path);
        if(!itensValidos.length) return;

        heroItem = normalizarItem(itensValidos[Math.floor(Math.random() * itensValidos.length)]);

        document.getElementById("heroTitle").textContent = getTitulo(heroItem);
        document.getElementById("heroDescription").textContent =
            heroItem.overview || "Sem descrição disponível no momento.";

        document.getElementById("heroType").textContent =
            getTipo(heroItem) === "tv" ? "📺 Série" : "🎬 Filme";

        document.getElementById("heroRating").textContent = `⭐ ${getNota(heroItem)}`;

        const heroImage = imagemTMDB(heroItem.backdrop_path, "w1280");
        if(heroImage){
            const preload = new Image(); preload.fetchPriority = "high"; preload.decoding = "async"; preload.src = heroImage;
            document.querySelector(".hero").style.backgroundImage = `
            linear-gradient(to top, rgba(10,10,10,1) 10%, rgba(10,10,10,.45) 55%, rgba(10,10,10,.2) 100%),
            url("${heroImage}")
        `;
        }

        document.getElementById("heroWatchBtn").onclick = () => abrirConteudo(heroItem);
        document.getElementById("heroDetailsBtn").onclick = () => abrirDetalhes(heroItem);

        const heroListBtn = document.getElementById("heroListBtn");
        heroListBtn.dataset.mode = "hero";
        heroListBtn.dataset.listItem = JSON.stringify(heroItem);
        heroListBtn.onclick = () => toggleMinhaLista(heroItem);

        atualizarHeroListBtn();

    }catch(error){
        console.error("Erro ao carregar hero:", error);
        document.getElementById("heroTitle").textContent = "Erro ao carregar destaque";
        document.getElementById("heroDescription").textContent = "Tente novamente mais tarde.";
    }
}

/* =========================
   CARDS HOME
========================= */
function criarCard(item, onClick, options = {}){
    item = normalizarItem(item);

    const imagePath = getImage(item);
    if(!imagePath) return document.createElement("div");

    const card = document.createElement("div");
    card.className = "card";
    if(options.top10) card.classList.add("top10-card");

    const titulo = getTitulo(item);
    const tipo = getTipo(item) === "tv" ? "Série" : "Filme";
    const ano = getAno(item);
    const nota = getNota(item);
    const isInList = estaNaLista(item);

    card.innerHTML = `
        ${options.top10 ? `<div class="top10-number">${options.rank}</div>` : ""}
        <img src="${escapeHTML(imagemTMDB(imagePath))}" alt="${escapeHTML(titulo)}" loading="lazy" decoding="async">
        <div class="card-overlay"></div>

        <div class="card-actions">
            ${
                options.showRemove
                ? `<button class="icon-btn remove-btn" title="Remover da lista">🗑</button>`
                : `<button class="icon-btn add-btn ${isInList ? "in-list" : ""}" title="Minha Lista">${isInList ? "✓" : "+"}</button>`
            }
        </div>

        <div class="card-content">
            <div class="card-title">${escapeHTML(titulo)}</div>
            <div class="card-meta">
                <span class="pill">${escapeHTML(tipo)}</span>
                <span class="pill">${escapeHTML(ano)}</span>
                <span class="pill">⭐ ${nota}</span>
            </div>
        </div>
    `;

    card.addEventListener("click", onClick);

    if(options.showRemove){
        const removeBtn = card.querySelector(".remove-btn");
        removeBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            removerDaLista(item, true);
        });
    }else{
        const addBtn = card.querySelector(".add-btn");
        addBtn.dataset.listItem = JSON.stringify(item);
        addBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            toggleMinhaLista(item);
        });
    }

    return card;
}

/* =========================
   CARD BUSCA
========================= */
function criarSearchCard(item){
    item = normalizarItem(item);

    const card = document.createElement("div");
    card.className = "search-card";

    const titulo = getTitulo(item);
    const tipo = getTipo(item) === "tv" ? "Série" : "Filme";
    const ano = getAno(item);
    const nota = getNota(item);
    const descricao = item.overview || "Sem descrição disponível.";
    const imagePath = item.poster_path || item.backdrop_path;

    if(!imagePath) return document.createElement("div");

    const inList = estaNaLista(item);

    card.innerHTML = `
        <img src="${escapeHTML(imagemTMDB(imagePath))}" alt="${escapeHTML(titulo)}" loading="lazy" decoding="async">
        <div class="search-card-body">
            <div class="search-card-title">${escapeHTML(titulo)}</div>

            <div class="search-card-meta">
                <span class="pill">${escapeHTML(tipo)}</span>
                <span class="pill">${escapeHTML(ano)}</span>
                <span class="pill">⭐ ${nota}</span>
            </div>

            <p class="search-card-desc">${escapeHTML(descricao)}</p>

            <div class="search-card-actions">
                <button class="search-action-btn search-watch">ℹ Ver detalhes</button>
                <button class="search-action-btn search-list ${inList ? "active" : ""}">
                    ${inList ? "✓ Na Lista" : "+ Minha Lista"}
                </button>
            </div>
        </div>
    `;

    card.addEventListener("click", () => abrirDetalhes(item));

    card.querySelector(".search-watch").addEventListener("click", (e) => {
        e.stopPropagation();
        abrirDetalhes(item);
    });

    const listBtn = card.querySelector(".search-list");
    listBtn.dataset.listItem = JSON.stringify(item);

    listBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleMinhaLista(item);
    });

    return card;
}

/* =========================
   ÚLTIMA REPRODUÇÃO
========================= */
function getLastPlaybackMap(){
    // Cada série possui seu próprio registro. A chave v2 evita que a reprodução
    // de uma série substitua o episódio salvo de outra série.
    const dataV2 = lerJSONLocal("poly_last_playback_v2", {});
    if(dataV2 && typeof dataV2 === "object" && !Array.isArray(dataV2)) return dataV2;
    return {};
}

function getLastPlayback(seriesId){
    const safeId = idNumerico(seriesId);
    if(!safeId) return null;
    const map = getLastPlaybackMap();
    const current = map[String(safeId)];
    if(current) return current;

    // Migra automaticamente os registros da versão anterior, sem perdê-los.
    const legacy = lerJSONLocal("poly_last_playback", {});
    const oldRecord = legacy && typeof legacy === "object" ? legacy[getSeriesStorageKey(safeId)] : null;
    if(oldRecord){
        map[String(safeId)] = oldRecord;
        storageSet("poly_last_playback_v2", JSON.stringify(map));
        return oldRecord;
    }
    return null;
}

function salvarUltimaReproducao(item, seasonNumber, episodeNumber){
    const safeId = idNumerico(item?.id);
    const season = numeroSeguro(seasonNumber, 1, 100);
    const episode = numeroSeguro(episodeNumber, 1, 500);
    if(!safeId || !season || !episode) return;
    const map = getLastPlaybackMap();
    map[String(safeId)] = {
        seriesId: safeId,
        season,
        episode,
        title: getTitulo(item),
        updatedAt: Date.now()
    };
    // localStorage mantém os dados após sair do site ou recarregar a página.
    storageSet("poly_last_playback_v2", JSON.stringify(map));
}

/* =========================
   EPISÓDIOS ASSISTIDOS
========================= */
function getWatchedEpisodesMap(){
    const data = lerJSONLocal("poly_watched_episodes", {}); return data && typeof data === "object" && !Array.isArray(data) ? data : {};
}

function saveWatchedEpisodesMap(map){
    storageSet("poly_watched_episodes", JSON.stringify(map));
}

function getSeriesStorageKey(seriesId){
    return `tv_${seriesId}`;
}

function getWatchedEpisodes(seriesId){
    const map = getWatchedEpisodesMap();
    return map[getSeriesStorageKey(seriesId)] || [];
}

function isEpisodeWatched(seriesId, seasonNumber, episodeNumber){
    const watched = getWatchedEpisodes(seriesId);
    return watched.some(ep =>
        ep.season === seasonNumber && ep.episode === episodeNumber
    );
}

function toggleEpisodeWatched(seriesId, seasonNumber, episodeNumber){
    const map = getWatchedEpisodesMap();
    const key = getSeriesStorageKey(seriesId);
    const watched = map[key] || [];

    const index = watched.findIndex(ep =>
        ep.season === seasonNumber && ep.episode === episodeNumber
    );

    if(index >= 0){
        watched.splice(index, 1);
        showToast(`Episódio T${seasonNumber}E${episodeNumber} desmarcado.`);
    }else{
        watched.push({
            season: seasonNumber,
            episode: episodeNumber
        });
        showToast(`Episódio T${seasonNumber}E${episodeNumber} marcado como assistido.`);
    }

    map[key] = watched;
    saveWatchedEpisodesMap(map);
}

function marcarEpisodeWatched(seriesId, seasonNumber, episodeNumber){
    const map = getWatchedEpisodesMap();
    const key = getSeriesStorageKey(seriesId);
    const watched = map[key] || [];

    const jaMarcado = watched.some(ep =>
        ep.season === seasonNumber && ep.episode === episodeNumber
    );

    if(!jaMarcado){
        watched.push({
            season: seasonNumber,
            episode: episodeNumber
        });
        map[key] = watched;
        saveWatchedEpisodesMap(map);
    }
}

function updateEpisodesProgress(seriesId, seasonNumber, totalEpisodes){
    const watched = getWatchedEpisodes(seriesId)
        .filter(ep => ep.season === seasonNumber).length;

    episodesProgress.textContent = `${watched}/${totalEpisodes} assistidos`;
}

/* =========================
   TEMPORADAS / EPISÓDIOS
========================= */
async function buscarDetalhesSerie(seriesId){
    try{
        const req = await tmdbFetch(`${TMDB_URL}/tv/${seriesId}?api_key=${TMDB_KEY}&language=pt-BR`);
        return await req.json();
    }catch(error){
        console.error("Erro ao buscar detalhes da série:", error);
        return null;
    }
}

async function buscarTemporada(seriesId, seasonNumber){
    try{
        const req = await tmdbFetch(
            `${TMDB_URL}/tv/${seriesId}/season/${seasonNumber}?api_key=${TMDB_KEY}&language=pt-BR`
        );
        return await req.json();
    }catch(error){
        console.error("Erro ao buscar temporada:", error);
        return null;
    }
}

function renderEpisodesLoading(){
    episodesList.innerHTML = `
        <div class="empty-state" style="padding:30px 10px;">
            <div class="loader"></div>
            <p>Carregando episódios...</p>
        </div>
    `;
}

function renderEpisodesEmpty(){
    episodesList.innerHTML = `
        <div class="empty-state" style="padding:30px 10px;">
            <p>Nenhum episódio encontrado nesta temporada.</p>
        </div>
    `;
}

async function carregarTemporadaDaSerie(seriesId, seasonNumber){
    renderEpisodesLoading();

    const seasonData = await buscarTemporada(seriesId, seasonNumber);

    if(!seasonData || !seasonData.episodes || !seasonData.episodes.length){
        episodesProgress.textContent = "0/0 assistidos";
        renderEpisodesEmpty();
        return;
    }

    const episodios = seasonData.episodes;
    episodesList.innerHTML = "";
    episodesList.className = "episodes-list";

    updateEpisodesProgress(seriesId, seasonNumber, episodios.length);

    episodios.forEach(ep => {
        const watched = isEpisodeWatched(seriesId, seasonNumber, ep.episode_number);
        const lastPlayback = getLastPlayback(seriesId);
        const isLastPlayback = Number(lastPlayback?.season) === Number(seasonNumber) && Number(lastPlayback?.episode) === Number(ep.episode_number);

        const card = document.createElement("div");
        card.className = "episode-card";

        const nome = ep.name || `Episódio ${ep.episode_number}`;
        const overview = ep.overview || "Sem descrição disponível para este episódio.";
        const nota = Number(ep.vote_average || 0).toFixed(1);
        const duracao = ep.runtime ? `${ep.runtime} min` : "Duração indisponível";

        card.innerHTML = `
            <div class="episode-left">
                <div class="episode-title">E${Number(ep.episode_number)||0} • ${escapeHTML(nome)}</div>

                <div class="episode-meta">
                    <span class="pill">Temporada ${numeroSeguro(seasonNumber,0,100) ?? 0}</span>
                    ${isLastPlayback ? '<span class="episode-last-played">▶ Última reprodução</span>' : ''}
                    <span class="pill">⭐ ${nota}</span>
                    <span class="pill">${escapeHTML(duracao)}</span>
                </div>

                <div class="episode-desc">${escapeHTML(overview)}</div>
            </div>

            <div class="episode-right">
                <button class="episode-watch-btn">▶ Assistir</button>
                <button class="episode-check-btn ${watched ? "active" : ""}">
                    ${watched ? "✓ Assistido" : "Marcar assistido"}
                </button>
            </div>
        `;

        const watchBtn = card.querySelector(".episode-watch-btn");
        const checkBtn = card.querySelector(".episode-check-btn");

        watchBtn.addEventListener("click", () => {
    const itemBase = currentDetailsItem
        ? normalizarItem(currentDetailsItem)
        : {
            id: seriesId,
            media_type: "tv",
            name: "Série"
        };

    salvarContinuarAssistindo(itemBase, {
        season: seasonNumber,
        episode: ep.episode_number,
        watchedLabel: `Continuar T${seasonNumber}E${ep.episode_number}`
    });

    prepararSessaoReproducao(itemBase, {season: seasonNumber, episode: ep.episode_number});
    const safeSeriesId = idNumerico(seriesId);
    const safeSeason = numeroSeguro(seasonNumber, 1, 100);
    const safeEpisode = numeroSeguro(ep.episode_number, 1, 500);
    if(!safeSeriesId || !safeSeason || !safeEpisode) return;
    salvarUltimaReproducao(itemBase, safeSeason, safeEpisode);
    episodesList.querySelectorAll(".episode-last-played").forEach(el => el.remove());
    const lastBadge = document.createElement("span");
    lastBadge.className = "episode-last-played";
    lastBadge.textContent = "▶ Última reprodução";
    card.querySelector(".episode-meta")?.appendChild(lastBadge);
    carregarFonteNoPlayer(`https://myembed.biz/serie/${safeSeriesId}/${safeSeason}/${safeEpisode}`);
    modalTitle.textContent = `${currentDetailsItem ? getTitulo(currentDetailsItem) : "Série"} • T${safeSeason}E${safeEpisode}`;
    player.classList.add("active");
});

        checkBtn.addEventListener("click", () => {
            toggleEpisodeWatched(seriesId, seasonNumber, ep.episode_number);

            const watchedNow = isEpisodeWatched(seriesId, seasonNumber, ep.episode_number);
            checkBtn.classList.toggle("active", watchedNow);
            checkBtn.textContent = watchedNow ? "✓ Assistido" : "Marcar assistido";

            updateEpisodesProgress(seriesId, seasonNumber, episodios.length);
        });

        episodesList.appendChild(card);
    });
}

async function montarPainelDeSerie(item){
    const detalhesSerie = await buscarDetalhesSerie(item.id);

    if(!detalhesSerie){
        episodesList.innerHTML = `
            <div class="empty-state" style="padding:30px 10px;">
                <p>Não foi possível carregar as temporadas.</p>
            </div>
        `;
        episodesProgress.textContent = "0/0 assistidos";
        return;
    }

    const temporadasValidas = (detalhesSerie.seasons || []).filter(season => season.season_number > 0);

    seasonSelect.innerHTML = "";

    if(!temporadasValidas.length){
        episodesList.innerHTML = `
            <div class="empty-state" style="padding:30px 10px;">
                <p>Essa série não possui temporadas disponíveis.</p>
            </div>
        `;
        episodesProgress.textContent = "0/0 assistidos";
        return;
    }

    temporadasValidas.forEach(season => {
        const option = document.createElement("option");
        option.value = season.season_number;
        option.textContent = season.name || `Temporada ${season.season_number}`;
        seasonSelect.appendChild(option);
    });

    const primeiraTemporada = Number(temporadasValidas[0].season_number);

    seasonSelect.onchange = async () => {
        const seasonNumber = Number(seasonSelect.value);
        await carregarTemporadaDaSerie(item.id, seasonNumber);
    };

    await carregarTemporadaDaSerie(item.id, primeiraTemporada);
}

/* =========================
   DETALHES
========================= */
function atualizarDetailsListBtn(item){
    const btn = document.getElementById("detailsListBtn");
    btn.dataset.mode = "details";
    btn.dataset.listItem = JSON.stringify(item);
    atualizarBotaoVisual(btn, item);
}

async function buscarTrailerTMDB(item){
    item = normalizarItem(item);
    const tipo = getTipo(item);

    try{
        const req = await tmdbFetch(`${TMDB_URL}/${tipo}/${item.id}/videos?api_key=${TMDB_KEY}&language=pt-BR`);
        const data = await req.json();

        const videos = data.results || [];
        const trailer =
            videos.find(v => v.site === "YouTube" && v.type === "Trailer") ||
            videos.find(v => v.site === "YouTube");

        return trailer || null;
    }catch(error){
        console.error("Erro ao buscar trailer:", error);
        return null;
    }
}

async function carregarRecomendacoes(item){
    item = normalizarItem(item);
    const tipo = getTipo(item);
    const container = document.getElementById("detailsRecommendations");
    container.innerHTML = `<div class="loader"></div>`;

    try{
        const req = await tmdbFetch(`${TMDB_URL}/${tipo}/${item.id}/recommendations?api_key=${TMDB_KEY}&language=pt-BR&page=1`);
        const data = await req.json();
        if(!currentDetailsItem || Number(currentDetailsItem.id) !== Number(item.id)) return;

        const itens = (data.results || [])
            .filter(i => i.backdrop_path || i.poster_path)
            .slice(0, 12);

        container.innerHTML = "";

        if(!itens.length){
            container.innerHTML = `
                <div class="empty-state" style="width:100%;">
                    <p>Nenhuma recomendação encontrada.</p>
                </div>
            `;
            return;
        }

        itens.forEach(rec => {
            rec.media_type = tipo;
            container.appendChild(criarCard(rec, () => abrirDetalhes(rec)));
        });

    }catch(error){
        console.error("Erro ao carregar recomendações:", error);
        container.innerHTML = `
            <div class="empty-state" style="width:100%;">
                <p>Erro ao carregar recomendações.</p>
            </div>
        `;
    }
}

async function abrirDetalhes(item, options = {}){
    item = normalizarItem(item);
    const safeId = idNumerico(item?.id);
    if(!safeId) return;
    item.id = safeId;
    item.media_type = getTipo(item) === "tv" ? "tv" : "movie";
    registrarHistorico(item);
    const itemDetalhesAnterior = currentDetailsItem;

    // Mantém a cadeia de detalhes: recomendações também podem ser abertas e desfeitas.
    if(currentPage === "details" && itemDetalhesAnterior && !options.fromBack){
        detailsBackStack.push({...itemDetalhesAnterior});
    }else if(currentPage !== "details" && !options.fromBack){
        detailsBackStack = [];
        previousPageBeforeDetails = currentPage;
        previousScrollY = window.scrollY;
    }
    currentDetailsItem = item;

    // agora mostra a tela de detalhes
    currentPage = "details";
    homeContent.classList.add("hidden");
    searchPage.classList.add("hidden");
    profilePage.classList.add("hidden");
    categoryPage.classList.add("hidden");
    detailsPage.classList.remove("hidden");
    window.scrollTo({ top:0, behavior:"smooth" });

    const detailsHero = document.getElementById("detailsHero");
    const detailsTitle = document.getElementById("detailsTitle");
    const detailsDescription = document.getElementById("detailsDescription");
    const detailsOverviewFull = document.getElementById("detailsOverviewFull");
    const detailsMeta = document.getElementById("detailsMeta");
    const detailsTrailerBox = document.getElementById("detailsTrailerBox");
    const detailsBreadcrumb = document.getElementById("detailsBreadcrumb");

    const titulo = getTitulo(item);
    const tipo = getTipo(item) === "tv" ? "Série" : "Filme";
    const ano = getAno(item);
    const nota = getNota(item);
    const imagem = item.backdrop_path || item.poster_path;

    detailsBreadcrumb.textContent = `${tipo} • ${ano}`;
    detailsTitle.textContent = titulo;
    detailsDescription.textContent = item.overview || "Sem descrição disponível.";
    detailsMeta.innerHTML = `
        <span class="badge">${escapeHTML(tipo)}</span>
        <span class="badge">${escapeHTML(ano)}</span>
        <span class="badge">⭐ ${nota}</span>
    `;

    renderDetailsRating(item);
    const trailerPromise = buscarTrailerTMDB(item);
    carregarRecomendacoes(item);

    if(getTipo(item) === "tv"){
        detailsLeftTitle.textContent = "Episódios";
        movieDetailsBox.classList.add("hidden");
        seriesEpisodesBox.classList.remove("hidden");

        episodesList.innerHTML = `
            <div class="empty-state" style="padding:30px 10px;">
                <div class="loader"></div>
                <p>Carregando temporadas...</p>
            </div>
        `;
        episodesProgress.textContent = "0/0 assistidos";

        await montarPainelDeSerie(item);
    }else{
        detailsLeftTitle.textContent = "Sinopse";
        movieDetailsBox.classList.remove("hidden");
        seriesEpisodesBox.classList.add("hidden");
        detailsOverviewFull.textContent = item.overview || "Sem sinopse disponível.";
    }

    const detailsImage = imagemTMDB(imagem, "w780");
    if(detailsImage){
        const preloadDetails = new Image(); preloadDetails.fetchPriority = "high"; preloadDetails.decoding = "async"; preloadDetails.src = detailsImage;
        detailsHero.style.backgroundImage = `
            linear-gradient(to top, rgba(10,10,10,1) 8%, rgba(10,10,10,.7) 38%, rgba(10,10,10,.35) 100%),
            url("${detailsImage}")
        `;
    }

    document.getElementById("detailsWatchBtn").onclick = () => {
    const continueList = getContinueWatching();
    const tipo = getTipo(item);

    const saved = continueList.find(i => i.id === item.id && getTipo(i) === tipo);

    // Se for série e tiver episódio salvo, continua do episódio salvo
    const savedSeason = numeroSeguro(saved?.season, 1, 100);
    const savedEpisode = numeroSeguro(saved?.episode, 1, 500);
    if(saved && tipo === "tv" && savedSeason && savedEpisode){
        prepararSessaoReproducao(item, {season: savedSeason, episode: savedEpisode});
        salvarUltimaReproducao(item, savedSeason, savedEpisode);
        carregarFonteNoPlayer(`https://myembed.biz/serie/${item.id}/${savedSeason}/${savedEpisode}`);
        modalTitle.textContent = `${getTitulo(item)} • T${savedSeason}E${savedEpisode}`;
        player.classList.add("active");
        return;
    }

    // senão abre normalmente
    abrirConteudo(item);
};

    atualizarDetailsListBtn(item);
    document.getElementById("detailsListBtn").onclick = () => toggleMinhaLista(item);

    detailsTrailerBox.innerHTML = `
        <div class="empty-state" style="padding:20px;height:100%;">
            <p>Carregando trailer...</p>
        </div>
    `;

    const trailer = await trailerPromise;
    if(!currentDetailsItem || Number(currentDetailsItem.id) !== safeId) return;

    if(trailer && typeof trailer.key === "string" && /^[A-Za-z0-9_-]{6,20}$/.test(trailer.key)){
        detailsTrailerBox.innerHTML = `
            <iframe
                src="https://www.youtube.com/embed/${trailer.key}"
                title="Trailer do título"
                referrerpolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                allowfullscreen
                loading="lazy">
            </iframe>
        `;

        document.getElementById("detailsTrailerBtn").onclick = () => {
            abrirTrailerNoModal(trailer.key, `Trailer • ${titulo}`);
        };
    }else{
        detailsTrailerBox.innerHTML = `
            <div class="empty-state" style="padding:20px;height:100%;">
                <p>Nenhum trailer disponível.</p>
            </div>
        `;

        document.getElementById("detailsTrailerBtn").onclick = () => {
            showToast("Trailer não disponível para este título.");
        };
    }

}


/* =========================
   RECOMENDAÇÕES PERSONALIZADAS
   Perfil e dados ficam apenas no navegador.
========================= */
async function carregarRecomendados(){
    const section = document.getElementById("recomendadosSec");
    const container = document.getElementById("recomendados");
    const subtitle = document.getElementById("recomendadosSub");
    if(!section || !container) return;

    const lista = getMinhaLista();
    const continuar = getContinueWatching();
    const historico = getProfileHistory();
    const ratings = Object.values(getPersonalRatings() || {}).filter(v => v && typeof v === "object" && v.id);

    // Avaliações positivas e títulos em que a pessoa demonstrou interesse têm maior prioridade.
    const seeds = [];
    const addSeed = (item, weight) => {
        if(!item || !item.id || !["movie","tv"].includes(getTipo(item))) return;
        const key = `${getTipo(item)}:${item.id}`;
        const existing = seeds.find(s => s.key === key);
        if(existing) existing.weight = Math.max(existing.weight, weight);
        else seeds.push({key, item:normalizarItem(item), weight});
    };

    ratings.forEach(r => {
        const rating = Number(r.rating || 0);
        if(rating >= 3) addSeed(r, rating >= 4 ? 5 + rating : 2 + rating);
        else if(rating <= 2) addSeed(r, -3);
    });
    continuar.forEach(item => addSeed(item, 4));
    historico.forEach(item => addSeed(item, 2));
    lista.forEach(item => addSeed(item, 3));

    if(!seeds.some(s => s.weight > 0)){
        section.classList.remove("hidden");
        container.innerHTML = "";
        if(subtitle) subtitle.textContent = "Adicione títulos à sua lista ou avalie o que assistiu para personalizar as sugestões.";
        const fallback = await tmdbFetch(`${TMDB_URL}/trending/all/week?api_key=${TMDB_KEY}&language=pt-BR`);
        const data = await fallback.json();
        (data.results || []).filter(i => ["movie","tv"].includes(i.media_type) && getImage(i))
            .slice(0,8).forEach(item => container.appendChild(criarCard(normalizarItem(item),()=>abrirDetalhes(normalizarItem(item)))));
        return;
    }

    section.classList.remove("hidden");
    container.innerHTML = '<div class="empty-state">Preparando recomendações…</div>';
    try{
        // Limita as fontes para evitar requisições excessivas.
        const sources = seeds.filter(s => s.weight > 0).sort((a,b)=>b.weight-a.weight).slice(0,6);
        const genreProfile = new Map();
        const sourceIds = new Set(sources.map(s=>s.key));
        const recommendationCounts = new Map();

        await Promise.all(sources.map(async source => {
            const tipo = getTipo(source.item);
            try{
                const detailReq = await tmdbFetch(`${TMDB_URL}/${tipo}/${source.item.id}?api_key=${TMDB_KEY}&language=pt-BR`);
                const detail = await detailReq.json();
                (detail.genres || []).forEach(g=>genreProfile.set(g.id,(genreProfile.get(g.id)||0)+source.weight));
            }catch(_){}

            try{
                const req = await tmdbFetch(`${TMDB_URL}/${tipo}/${source.item.id}/recommendations?api_key=${TMDB_KEY}&language=pt-BR&page=1`);
                const data = await req.json();
                (data.results || []).forEach(item=>{
                    const candidateType=item.media_type || tipo;
                    if(!["movie","tv"].includes(candidateType)) return;
                    const key=`${candidateType}:${item.id}`;
                    if(sourceIds.has(key)) return;
                    const previous=recommendationCounts.get(key);
                    recommendationCounts.set(key,{item:normalizarItem({...item,media_type:candidateType}),count:(previous?.count||0)+source.weight});
                });
            }catch(_){}
        }));

        // Fallback populacional para ampliar a seleção caso as recomendações por fonte sejam escassas.
        if(recommendationCounts.size < 12){
            try{
                const req=await tmdbFetch(`${TMDB_URL}/trending/all/week?api_key=${TMDB_KEY}&language=pt-BR`);
                const data=await req.json();
                (data.results||[]).forEach(item=>{
                    if(!["movie","tv"].includes(item.media_type)) return;
                    const key=`${item.media_type}:${item.id}`;
                    if(sourceIds.has(key)) return;
                    const prev=recommendationCounts.get(key);
                    recommendationCounts.set(key,{item:normalizarItem(item),count:(prev?.count||0)+0.5});
                });
            }catch(_){}
        }

        const candidates=[...recommendationCounts.values()].map(({item,count})=>{
            const key=`${getTipo(item)}:${item.id}`;
            const genreScore=(item.genre_ids||[]).reduce((sum,id)=>sum+(genreProfile.get(id)||0),0);
            const popularity=Number(item.popularity||0);
            const vote=Number(item.vote_average||0);
            return {item,score:count*2+genreScore+Math.min(popularity/20,2)+vote/10,key};
        }).filter(c=>!estaNaLista(c.item)&&!continuar.some(i=>`${getTipo(i)}:${i.id}`===c.key))
        .sort((a,b)=>b.score-a.score);

        container.innerHTML="";
        const chosen=candidates.slice(0,18);
        if(!chosen.length){
            container.innerHTML='<div class="empty-state">Ainda não encontramos sugestões. Continue explorando o catálogo!</div>';
            if(subtitle) subtitle.textContent="Vamos aprender seus gostos conforme você usa o Poly TV+.";
            return;
        }
        chosen.forEach(({item})=>container.appendChild(criarCard(item,()=>abrirDetalhes(item))));
        if(subtitle) subtitle.textContent="Sugestões com base no que você salva, assiste e avalia";
    }catch(error){
        console.error("Erro nas recomendações personalizadas:",error);
        container.innerHTML='<div class="empty-state">Não foi possível carregar sugestões agora.</div>';
    }
}

/* =========================
   CARREGAR SEÇÕES
========================= */
async function carregarTop10(){
    try{
        const req = await tmdbFetch(`${TMDB_URL}/trending/all/week?api_key=${TMDB_KEY}&language=pt-BR`);
        const data = await req.json();

        const container = document.getElementById("top10");
        container.innerHTML = "";

        const itens = (data.results || [])
            .filter(item => (item.media_type === "movie" || item.media_type === "tv") && item.backdrop_path)
            .slice(0,10);

        itens.forEach((item, index) => {
            item = normalizarItem(item);
            container.appendChild(
                criarCard(item, () => abrirDetalhes(item), {
                    top10:true,
                    rank:index + 1
                })
            );
        });

    }catch(error){
        console.error("Erro ao carregar top 10:", error);
    }
}

async function carregarFilmes(){
    try{
        const req = await tmdbFetch(`${TMDB_URL}/movie/popular?api_key=${TMDB_KEY}&language=pt-BR&page=1`);
        const data = await req.json();

        const container = document.getElementById("filmes");
        container.innerHTML = "";

        (data.results || []).forEach(filme => {
            if(!filme.backdrop_path) return;
            filme.media_type = "movie";
            container.appendChild(criarCard(filme, () => abrirDetalhes(filme)));
        });
    }catch(error){
        console.error("Erro ao carregar filmes:", error);
    }
}

async function carregarSeries(){
    try{
        const req = await tmdbFetch(`${TMDB_URL}/tv/popular?api_key=${TMDB_KEY}&language=pt-BR&page=1`);
        const data = await req.json();

        const container = document.getElementById("series");
        container.innerHTML = "";

        (data.results || []).forEach(serie => {
            if(!serie.backdrop_path) return;
            serie.media_type = "tv";
            container.appendChild(criarCard(serie, () => abrirDetalhes(serie)));
        });
    }catch(error){
        console.error("Erro ao carregar séries:", error);
    }
}

async function carregarAnimacoes(){
    try{
        const req = await tmdbFetch(`${TMDB_URL}/discover/movie?api_key=${TMDB_KEY}&language=pt-BR&with_genres=16`);
        const data = await req.json();

        const container = document.getElementById("animacoes");
        container.innerHTML = "";

        (data.results || []).forEach(animacao => {
            if(!animacao.backdrop_path) return;
            animacao.media_type = "movie";
            container.appendChild(criarCard(animacao, () => abrirDetalhes(animacao)));
        });
    }catch(error){
        console.error("Erro ao carregar animações:", error);
    }
}

/* =========================
   BUSCA
========================= */
function renderLoadingBusca(){
    searchResults.innerHTML = `<div class="loader"></div>`;
}

function renderBuscaVazia(texto){
    searchResults.innerHTML = `
        <div class="empty-state">
            <h3>Nenhum resultado encontrado</h3>
            <p>Não encontramos nada para <strong>${escapeHTML(texto)}</strong>.</p>
        </div>
    `;
}

function inicializarFiltrosBusca(){
    const genreSelect = document.getElementById("searchGenreFilter");
    if(!genreSelect || genreSelect.dataset.ready) return;
    Object.entries(searchGenres).sort((a,b)=>a[1].localeCompare(b[1],"pt-BR")).forEach(([id,nome])=>{
        const option=document.createElement("option"); option.value=id; option.textContent=nome; genreSelect.appendChild(option);
    });
    genreSelect.dataset.ready="1";
    [ ["searchTypeFilter","type"],["searchGenreFilter","genre"],["searchYearFilter","year"],["searchSortFilter","sort"] ].forEach(([id,key])=>{
        const el=document.getElementById(id); el.addEventListener("change",()=>{searchFilters[key]=el.value;renderFiltrosBusca();});
        if(key==="year") el.addEventListener("input",()=>{searchFilters.year=el.value;renderFiltrosBusca();});
    });
    document.getElementById("searchFiltersReset").addEventListener("click",()=>{
        Object.assign(searchFilters,{type:"all",genre:"all",year:"",sort:"relevance"});
        document.getElementById("searchTypeFilter").value="all"; genreSelect.value="all";
        document.getElementById("searchYearFilter").value="";document.getElementById("searchSortFilter").value="relevance";renderFiltrosBusca();
    });
}
function renderFiltrosBusca(){
    if(!searchItemsCache.length)return;
    let items=searchItemsCache.filter(item=>{
        if(searchFilters.type!=="all"&&item.media_type!==searchFilters.type)return false;
        if(searchFilters.genre!=="all"&&!(item.genre_ids||[]).includes(Number(searchFilters.genre)))return false;
        if(searchFilters.year){const date=item.release_date||item.first_air_date||"";if(!date.startsWith(searchFilters.year))return false;}
        return true;
    });
    if(searchFilters.sort==="rating")items.sort((a,b)=>(b.vote_average||0)-(a.vote_average||0));
    else if(searchFilters.sort==="date")items.sort((a,b)=>String(b.release_date||b.first_air_date||"").localeCompare(String(a.release_date||a.first_air_date||"")));
    else if(searchFilters.sort==="title")items.sort((a,b)=>getTitulo(a).localeCompare(getTitulo(b),"pt-BR"));
    searchSubtitle.textContent=`${items.length} resultado${items.length===1?"":"s"} · Filtre e organize o catálogo`;
    if(!items.length){renderBuscaVazia(searchInput.value||"sua pesquisa");return;}
    const grid=document.createElement("div");grid.className="grid";items.forEach(item=>grid.appendChild(criarSearchCard(item)));
    searchResults.replaceChildren(grid);
}
async function buscarConteudo(query){
    const texto=String(query||"").trim().slice(0,100);const versaoBusca=++searchRequestVersion;
    if(!texto){voltarParaHome();return;}
    abrirTelaBusca();searchPageTitle.textContent=`Resultados para: "${texto}"`;searchSubtitle.textContent="Filmes e séries encontrados";renderLoadingBusca();inicializarFiltrosBusca();
    try{
        const req=await tmdbFetch(`${TMDB_URL}/search/multi?api_key=${TMDB_KEY}&language=pt-BR&query=${encodeURIComponent(texto)}`);const data=await req.json();if(versaoBusca!==searchRequestVersion)return;
        searchItemsCache=(data.results||[]).filter(item=>(item.media_type==="movie"||item.media_type==="tv")&&(item.poster_path||item.backdrop_path));
        renderFiltrosBusca();
    }catch(error){if(versaoBusca!==searchRequestVersion)return;console.error("Erro na busca:",error);searchResults.innerHTML=`<div class="empty-state"><h3>Erro na busca</h3><p>Não foi possível buscar os resultados agora.</p></div>`;}
}

/* Buscar digitando com delay */
searchInput.addEventListener("input", (e) => {
    searchRequestVersion++;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        buscarConteudo(e.target.value.slice(0, 100));
    }, 350);
});


let categoryItemsCache = [];
let categoryFilters = {type:"all", genre:"all", year:"", sort:"relevance"};
function criarFiltrosCategoria(){
    const filtros=document.createElement("div"); filtros.className="category-advanced-filters";
    filtros.innerHTML=`<select id="catType"><option value="all">Todos</option><option value="movie">Filmes</option><option value="tv">Séries</option></select><select id="catGenre"><option value="all">Todos os gêneros</option></select><input id="catYear" type="number" min="1900" max="2099" placeholder="Ano"><select id="catSort"><option value="relevance">Relevância</option><option value="rating">Melhor avaliação</option><option value="date">Mais recentes</option><option value="title">A–Z</option></select><button id="catReset" type="button">Limpar filtros</button>`;
    categoryResults.appendChild(filtros);
    const g=filtros.querySelector('#catGenre'); Object.entries(searchGenres).sort((a,b)=>a[1].localeCompare(b[1],'pt-BR')).forEach(([id,n])=>{let o=document.createElement('option');o.value=id;o.textContent=n;g.appendChild(o);});
    [['catType','type'],['catGenre','genre'],['catYear','year'],['catSort','sort']].forEach(([id,key])=>filtros.querySelector('#'+id).addEventListener(id==='catYear'?'input':'change',e=>{categoryFilters[key]=e.target.value;renderItensCategoriaFiltrados();}));
    filtros.querySelector('#catReset').addEventListener('click',()=>{categoryFilters={type:'all',genre:'all',year:'',sort:'relevance'};filtros.querySelector('#catType').value='all';g.value='all';filtros.querySelector('#catYear').value='';filtros.querySelector('#catSort').value='relevance';renderItensCategoriaFiltrados();});
}
function renderItensCategoriaFiltrados(){
    const grid=ensureCategoryGrid(); grid.replaceChildren(); let items=categoryItemsCache.filter(item=>{if(categoryFilters.type!=='all'&&item.media_type!==categoryFilters.type)return false;if(categoryFilters.genre!=='all'&&!(item.genre_ids||[]).includes(Number(categoryFilters.genre)))return false;if(categoryFilters.year){const d=item.release_date||item.first_air_date||'';if(!d.startsWith(categoryFilters.year))return false;}return true;});
    if(categoryFilters.sort==='rating')items.sort((a,b)=>(b.vote_average||0)-(a.vote_average||0));else if(categoryFilters.sort==='date')items.sort((a,b)=>String(b.release_date||b.first_air_date||'').localeCompare(String(a.release_date||a.first_air_date||'')));else if(categoryFilters.sort==='title')items.sort((a,b)=>getTitulo(a).localeCompare(getTitulo(b),'pt-BR'));
    items.forEach(item=>grid.appendChild(criarSearchCard(item)));
    if(!items.length&&categoryItemsCache.length){grid.innerHTML='<div class="empty-state"><h3>Nenhum título corresponde</h3><p>Tente ajustar ou limpar os filtros.</p></div>'; }
}

/* =========================
   CATEGORIAS + ROLAGEM INFINITA
========================= */
function ensureCategoryGrid(){
    let grid = categoryResults.querySelector(".grid");

    if(!grid){
        grid = document.createElement("div");
        grid.className = "grid";
        categoryResults.appendChild(grid);
    }

    return grid;
}

function renderCategoryLoader(){
    let loader = document.getElementById("categoryLoader");

    if(!loader){
        loader = document.createElement("div");
        loader.id = "categoryLoader";
        loader.className = "loader";
        categoryResults.appendChild(loader);
    }

    loader.style.display = "block";
}

function hideCategoryLoader(){
    const loader = document.getElementById("categoryLoader");
    if(loader) loader.style.display = "none";
}

function renderCategoryEmpty(title){
    categoryResults.innerHTML = `
        <div class="empty-state">
            <h3>Nenhum item encontrado</h3>
            <p>Não encontramos títulos em <strong>${escapeHTML(title)}</strong>.</p>
        </div>
    `;
}

function getCategoryConfig(category){
    switch(category){
        case "movies":
            return {
                title: "Filmes",
                subtitle: "Todos os filmes populares",
                endpoint: `${TMDB_URL}/movie/popular?api_key=${TMDB_KEY}&language=pt-BR&page=`
            };

        case "series":
            return {
                title: "Séries",
                subtitle: "Séries populares para maratonar",
                endpoint: `${TMDB_URL}/tv/popular?api_key=${TMDB_KEY}&language=pt-BR&page=`
            };

        case "animations":
            return {
                title: "Animações",
                subtitle: "Animações para todas as idades",
                endpoint: `${TMDB_URL}/discover/movie?api_key=${TMDB_KEY}&language=pt-BR&with_genres=16&page=`
            };

            case "animes":
    return {
        title: "Animes",
        subtitle: "Animes para maratonar",
        endpoint: `${TMDB_URL}/discover/tv?api_key=${TMDB_KEY}&language=pt-BR&with_genres=16&with_origin_country=JP&sort_by=popularity.desc&page=`
    };

    case "romance":
    return {
        title: "Romances",
        subtitle: "Filmes e séries de romance",
        movieEndpoint: `${TMDB_URL}/discover/movie?api_key=${TMDB_KEY}&language=pt-BR&with_genres=10749&sort_by=popularity.desc&page=`,
        tvEndpoint: `${TMDB_URL}/discover/tv?api_key=${TMDB_KEY}&language=pt-BR&with_genres=10749&sort_by=popularity.desc&page=`
    };

case "action":
    return {
        title: "Ação",
        subtitle: "Filmes e séries de ação",
        movieEndpoint: `${TMDB_URL}/discover/movie?api_key=${TMDB_KEY}&language=pt-BR&with_genres=28&sort_by=popularity.desc&page=`,
        tvEndpoint: `${TMDB_URL}/discover/tv?api_key=${TMDB_KEY}&language=pt-BR&with_genres=10759&sort_by=popularity.desc&page=`
    };

    case "dorama":
    return {
        title: "Doramas",
        subtitle: "Doramas para assistir",
        endpoint: `${TMDB_URL}/discover/tv?api_key=${TMDB_KEY}&language=pt-BR&with_origin_country=KR&sort_by=popularity.desc&page=`
    };

    case "turkish":
    return {
        title: "Novelas Turcas",
        subtitle: "Novelas turcas para assistir",
        endpoint: `${TMDB_URL}/discover/tv?api_key=${TMDB_KEY}&language=pt-BR&with_origin_country=TR&sort_by=popularity.desc&page=`
    };

            case "continue":
    return {
        title: "Continuar Assistindo",
        subtitle: "Retome filmes e séries de onde parou"
    };

        case "mylist":
            return {
                title: "Minha Lista",
                subtitle: "Os títulos que você salvou"
            };

        default:
            return null;
    }
}

let categoryTypeFilter = "all";

function criarFiltrosTipo(){

    const filtros = document.createElement("div");

    filtros.className = "category-type-filters";

    filtros.innerHTML = `
        <button class="type-filter active" data-type="all">
            Todos
        </button>

        <button class="type-filter" data-type="movie">
            Filmes
        </button>

        <button class="type-filter" data-type="tv">
            Séries
        </button>
    `;

    categoryResults.appendChild(filtros);

    filtros.querySelectorAll(".type-filter").forEach(button => {

        button.addEventListener("click", () => {

            const type = button.dataset.type;

            if(categoryTypeFilter === type) return;

            categoryTypeFilter = type;

            filtros.querySelectorAll(".type-filter")
                .forEach(btn => btn.classList.remove("active"));

            button.classList.add("active");

            currentCategoryPage = 1;
            hasMoreCategoryItems = true;

            const grid = categoryResults.querySelector(".grid");

            if(grid){
                grid.remove();
            }

            carregarMaisCategoria();
        });

    });
}

async function abrirCategoria(category){
    const config = getCategoryConfig(category);
    if(!config) return;

    currentCategory = category;
currentCategoryPage = 1;
hasMoreCategoryItems = true;

if(category === "romance" || category === "action"){
    categoryTypeFilter = "all";
}

    abrirTelaCategoria();

    categoryPageTitle.textContent = config.title;
    categorySubtitle.textContent = config.subtitle;
    categoryResults.innerHTML = "";
    categoryItemsCache=[]; categoryFilters={type:"all",genre:"all",year:"",sort:"relevance"};
    if(category !== "mylist" && category !== "continue") criarFiltrosCategoria();


    if(category === "mylist"){
    renderMinhaListaCategoria();
    return;
}

if(category === "continue"){
    renderContinuarAssistindoCategoria();
    return;
}

    await carregarMaisCategoria();
}

async function carregarMaisCategoria(){
    if(!currentCategory || isCategoryLoading || !hasMoreCategoryItems) return;

    const config = getCategoryConfig(currentCategory);
    if(!config) return;

    isCategoryLoading = true;
    renderCategoryLoader();

    try{
        let data;

if(currentCategory === "romance" || currentCategory === "action"){

    let endpoint;

    if(categoryTypeFilter === "movie"){
        endpoint = config.movieEndpoint;
    }

    else if(categoryTypeFilter === "tv"){
        endpoint = config.tvEndpoint;
    }

    else{
        const [movieReq, tvReq] = await Promise.all([
            tmdbFetch(`${config.movieEndpoint}${currentCategoryPage}`),
            tmdbFetch(`${config.tvEndpoint}${currentCategoryPage}`)
        ]);

        const [movieData, tvData] = await Promise.all([
            movieReq.json(),
            tvReq.json()
        ]);

        const movies = (movieData.results || []).map(item => ({
            ...item,
            media_type: "movie"
        }));

        const series = (tvData.results || []).map(item => ({
            ...item,
            media_type: "tv"
        }));

        data = {
            results: [
                ...movies,
                ...series
            ],
            total_pages: Math.max(
                movieData.total_pages || 1,
                tvData.total_pages || 1
            )
        };
    }

    if(endpoint){

        const req = await tmdbFetch(
            `${endpoint}${currentCategoryPage}`
        );

        data = await req.json();

        data.results = (data.results || []).map(item => ({
            ...item,
            media_type: categoryTypeFilter
        }));
    }

}else{

    const req = await tmdbFetch(
        `${config.endpoint}${currentCategoryPage}`
    );

    data = await req.json();
}

        const itens = (data.results || []).filter(item => item.poster_path || item.backdrop_path);

        if(!itens.length){
            if(currentCategoryPage === 1){
                renderCategoryEmpty(config.title);
            }
            hasMoreCategoryItems = false;
            hideCategoryLoader();
            isCategoryLoading = false;
            return;
        }

        itens.forEach(item => {
            if(currentCategory === "movies" || currentCategory === "animations") item.media_type = "movie";
            else if(currentCategory === "series" || currentCategory === "animes" || currentCategory === "dorama" || currentCategory === "turkish") item.media_type = "tv";
        });
        categoryItemsCache.push(...itens);
        renderItensCategoriaFiltrados();

        currentCategoryPage++;

        if(currentCategoryPage > (data.total_pages || 1)){
            hasMoreCategoryItems = false;
        }

    }catch(error){
        console.error("Erro ao carregar categoria:", error);

        if(currentCategoryPage === 1){
            categoryResults.innerHTML = `
                <div class="empty-state">
                    <h3>Erro ao carregar categoria</h3>
                    <p>Não foi possível carregar os títulos agora.</p>
                </div>
            `;
        }
    }

    hideCategoryLoader();
    isCategoryLoading = false;
}

function renderMinhaListaCategoria(){
    const lista = getMinhaLista();
    categoryResults.innerHTML = "";

    if(!lista.length){
        categoryResults.innerHTML = `
            <div class="empty-state">
                <h3>Sua lista está vazia</h3>
                <p>Adicione filmes e séries para aparecerem aqui.</p>
            </div>
        `;
        return;
    }

    const grid = document.createElement("div");
    grid.className = "grid";

    lista.forEach(item => {
        grid.appendChild(criarSearchCard(item));
    });

    categoryResults.appendChild(grid);
}

/* =========================
   EVENTOS
========================= */
backHomeBtn.addEventListener("click", voltarParaPaginaAnterior);
backFromDetailsBtn.addEventListener("click", voltarDaTelaDetalhes);
backCategoryBtn.addEventListener("click", voltarParaPaginaAnterior);
backProfileBtn.addEventListener("click", voltarParaPaginaAnterior);
logoBtn.addEventListener("click", mostrarHome);

saveProfileBtn.addEventListener("click", () => {
    const name = profileNameInput.value.trim().slice(0, 30);
    profileNameInput.value = name;

    if(name){
        storageSet("poly_profile_name", name);
        showToast("Perfil salvo.");
    }else{
        storageRemove("poly_profile_name");
        showToast("Nome do perfil removido.");
    }

    renderMeuEspaco();
});

profilePhotoBtn.addEventListener("click", () => profilePhotoInput.click());
profileAvatar.addEventListener("click", () => profilePhotoInput.click());
profileAvatar.addEventListener("keydown", (e) => {
    if(e.key === "Enter" || e.key === " "){ e.preventDefault(); profilePhotoInput.click(); }
});
profilePhotoInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    prepararFotoPerfil(file);
    e.target.value = "";
});
removeProfilePhotoBtn.addEventListener("click", () => {
    storageRemove("poly_profile_photo");
    renderProfilePhoto();
    showToast("Foto de perfil removida.");
});

profileNameInput.addEventListener("keydown", (e) => {
    if(e.key === "Enter") saveProfileBtn.click();
});

profileListBtn.addEventListener("click", () => abrirCategoria("mylist"));
profileContinueBtn.addEventListener("click", () => abrirCategoria("continue"));

clearHistoryBtn.addEventListener("click", () => {
    if(!getProfileHistory().length){ showToast("O histórico já está vazio."); return; }
    storageRemove("poly_history");
    renderMeuEspaco();
    showToast("Histórico limpo.");
});

profileRandomBtn.addEventListener("click", () => {
    const lista = getMinhaLista();
    if(!lista.length){
        showToast("Adicione títulos à Minha Lista primeiro.");
        return;
    }
    const item = lista[Math.floor(Math.random() * lista.length)];
    abrirDetalhes(item);
});

/* =========================
   MENU MOBILE
========================= */

const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const mobileMenu = document.getElementById("mobileMenu");

/* MENU DE CATEGORIAS — PC */
const desktopCategoriesBtn = document.getElementById("desktopCategoriesBtn");
const desktopCategoriesPanel = document.getElementById("desktopCategoriesPanel");

if(desktopCategoriesBtn && desktopCategoriesPanel){
    desktopCategoriesBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const aberto = desktopCategoriesPanel.classList.toggle("open");
        desktopCategoriesBtn.setAttribute("aria-expanded", aberto ? "true" : "false");
    });

    document.addEventListener("click", (e) => {
        if(!e.target.closest("#desktopCategoriesWrap")){
            desktopCategoriesPanel.classList.remove("open");
            desktopCategoriesBtn.setAttribute("aria-expanded", "false");
        }
    });
}

mobileMenuBtn.addEventListener("click", () => {

    mobileMenu.classList.toggle("open");

});

/* Menu */
document.querySelectorAll(".menu-link").forEach(link => {
    link.addEventListener("click", (e) => {
        e.preventDefault();

        const page = link.dataset.page;
        const category = link.dataset.category;

        /* Fecha os menus */
        mobileMenu.classList.remove("open");
        if(desktopCategoriesPanel) desktopCategoriesPanel.classList.remove("open");
        if(desktopCategoriesBtn) desktopCategoriesBtn.setAttribute("aria-expanded", "false");

        if(page === "home"){
            mostrarHome();
            return;
        }

        if(page === "profile"){
            abrirMeuEspaco();
            return;
        }

        if(category){
            abrirCategoria(category);
        }
    });
});

window.addEventListener("scroll", async () => {
    if(currentPage !== "category") return;
    if(currentCategory === "mylist" || currentCategory === "continue") return;
    if(isCategoryLoading || !hasMoreCategoryItems) return;

    const scrollTop = window.scrollY;
    const windowHeight = window.innerHeight;
    const fullHeight = document.documentElement.scrollHeight;

    if(scrollTop + windowHeight >= fullHeight - 600){
        await carregarMaisCategoria();
    }
}, { passive: true });

/* =========================
   INIT
========================= */
const tmdbKeyBtn = document.getElementById("tmdbKeyBtn");
const tmdbKeyForm = document.getElementById("tmdbKeyForm");
const tmdbKeyInput = document.getElementById("tmdbKeyInput");
const tmdbKeyCancel = document.getElementById("tmdbKeyCancel");
const tmdbKeyToggle = document.getElementById("tmdbKeyToggle");

if(tmdbKeyBtn) tmdbKeyBtn.addEventListener("click", () => configurarChaveTMDB(true));
if(tmdbKeyCancel) tmdbKeyCancel.addEventListener("click", fecharModalChaveTMDB);
if(tmdbKeyToggle && tmdbKeyInput){
    tmdbKeyToggle.addEventListener("click", () => {
        const mostrar = tmdbKeyInput.type === "password";
        tmdbKeyInput.type = mostrar ? "text" : "password";
        tmdbKeyToggle.textContent = mostrar ? "Ocultar" : "Mostrar";
        tmdbKeyToggle.setAttribute("aria-pressed", mostrar ? "true" : "false");
    });
}
if(tmdbKeyForm){
    tmdbKeyForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const chave = (tmdbKeyInput?.value || "").trim();
        const erro = document.getElementById("tmdbKeyError");
        if(!/^[a-f0-9]{32}$/i.test(chave)){
            if(erro) erro.textContent = "Essa chave não parece válida. Confira os 32 caracteres da chave API v3.";
            tmdbKeyInput?.focus();
            return;
        }
        try{
            if(!storageSet("poly_tmdb_key", chave)) throw new Error("Armazenamento indisponível");
            TMDB_KEY = chave;
            if(erro) erro.textContent = "";
            window.location.reload();
        }catch(error){
            if(erro) erro.textContent = "Não foi possível salvar neste navegador. Verifique as permissões de armazenamento.";
        }
    });
}


/* =========================
   CARREGAMENTO DE IMAGENS
   Fade-in e tratamento de falhas nas capas
========================= */
document.addEventListener("load", (event) => {
    const img = event.target;
    if(!(img instanceof HTMLImageElement)) return;
    img.classList.add("image-loaded");
    img.classList.remove("image-error");
    img.parentElement?.classList.remove("image-failed");
}, true);

document.addEventListener("error", (event) => {
    const img = event.target;
    if(!(img instanceof HTMLImageElement)) return;
    img.classList.add("image-error");
    img.classList.remove("image-loaded");
    img.parentElement?.classList.add("image-failed");
}, true);

if(configurarChaveTMDB(false)){
    carregarHero();
    carregarTop10();
    carregarRecomendados();
    carregarFilmes();
    carregarSeries();
    carregarAnimacoes();
    renderContinuarAssistindo();
    renderMinhaLista();
}
