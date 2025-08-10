
import React, { useEffect, useMemo, useRef, useState } from "react";

const EMOTIONS_DEFAULT = [
  "Alegría","Tristeza","Ira","Miedo","Sorpresa","Desprecio",
  "Asombro","Vergüenza","Culpa","Envidia","Gratitud","Amor",
];

const EMOTION_GUIDE = {
  Alegría: { desc: "Estado de bienestar y satisfacción.", ejemplo: "Tras un paseo con amigos, te sientes ligero y conectado." },
  Tristeza: { desc: "Pérdida, vacío o desánimo.", ejemplo: "Después de una discusión, notas ganas de aislarte y llorar." },
  Ira: { desc: "Activación ante una injusticia o límite vulnerado.", ejemplo: "Al criticarte injustamente en el trabajo, te sube el calor y elevas la voz." },
  Miedo: { desc: "Amenaza percibida; anticipación de daño.", ejemplo: "Antes de hablar en público, se te acelera el pulso y dudas de ti." },
  Sorpresa: { desc: "Reacción a lo inesperado.", ejemplo: "Un amigo te visita sin avisar y te quedas unos segundos en shock." },
  Desprecio: { desc: "Rechazo desde superioridad hacia algo/alguien.", ejemplo: "Piensas que el otro 'no merece' tu atención y apartas la mirada." },
  Asombro: { desc: "Admiración intensa ante algo grandioso o bello.", ejemplo: "Ves un paisaje nuevo y te quedas en silencio, con piel de gallina." },
  Vergüenza: { desc: "Exposición incómoda de algo propio; deseo de esconderse.", ejemplo: "Te equivocas delante del grupo y te ruborizas." },
  Culpa: { desc: "Reconocimiento de haber dañado una norma o a alguien.", ejemplo: "Respondiste mal y luego piensas que debiste disculparte." },
  Envidia: { desc: "Deseo de lo que otro tiene con malestar por la comparación.", ejemplo: "Ves el ascenso de un compañero y te sientes pequeño y molesto." },
  Gratitud: { desc: "Aprecio por un beneficio recibido.", ejemplo: "Alguien te ayuda sin pedir nada y te nace agradecer." },
  Amor: { desc: "Vínculo afectivo de cuidado y cercanía.", ejemplo: "Acompañas a un familiar enfermo y sientes ternura y presencia." },
};

const STORAGE_KEY = "emotionlog_v4";

function uid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
function saveToStorage(data) { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : { entries: [], emotions: EMOTIONS_DEFAULT };
    const entries = (parsed.entries || []).map((e) => {
      if (Array.isArray(e.emotions)) return e;
      if (e.emotion && typeof e.emotion === "string") return { ...e, emotions: [e.emotion] };
      return { ...e, emotions: [] };
    });
    return { entries, emotions: parsed.emotions || EMOTIONS_DEFAULT };
  } catch { return { entries: [], emotions: EMOTIONS_DEFAULT }; }
}
function formatDateInputValue(d) { const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }

function useSpeechRecognition() {
  const [supported, setSupported] = useState(false);
  const recogRef = useRef(null);
  useEffect(() => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (SR) { setSupported(true); const r = new SR(); r.lang = "es-ES"; r.interimResults = false; r.maxAlternatives = 1; recogRef.current = r; } }, []);
  const start = (onResult) => { if (!recogRef.current) return; recogRef.current.onresult = (ev) => { const text = ev.results[0][0].transcript; onResult(text); }; try { recogRef.current.start(); } catch {} };
  return { supported, start };
}

function buildCopyText(e) {
  return [
    "Nuevo registro emocional:",
    `Fecha/hora: ${e.datetime}`,
    `Emociones: ${e.emotions.join(", ")}`,
    `Situación: ${e.situation}`,
    `Lugar: ${e.place}`,
    `Personas: ${e.people}`,
    `Pensamientos: ${e.thoughts}`,
    `Intensidad (0-10): ${e.intensity}`,
    `Conducta: ${e.actions}`,
    `Notas: ${e.notes}`,
  ].join("\\n");
}

function buildCSV(entries) {
  const headers = ["datetime","emotions","situation","place","people","thoughts","intensity","actions","notes"];
  const rows = entries.map((e) => headers.map((h) => String(h === "emotions" ? (e.emotions||[]).join(";") : e[h] ?? "").replaceAll("\\n", " ")).join(","));
  return [headers.join(","), ...rows].join("\\n");
}

export default function App() {
  const [{ entries, emotions }, setData] = useState(loadFromStorage());
  useEffect(() => { saveToStorage({ entries, emotions }); }, [entries, emotions]);

  const [form, setForm] = useState(() => ({
    id: uid(),
    datetime: formatDateInputValue(new Date()),
    situation: "",
    place: "",
    people: "",
    thoughts: "",
    emotions: [],
    intensity: 5,
    actions: "",
    notes: "",
  }));
  const [filters, setFilters] = useState({ emotion: "", dateFrom: "", dateTo: "" });
  const [copyText, setCopyText] = useState("");
  const [showGuide, setShowGuide] = useState(false);
  const [guideEmotion, setGuideEmotion] = useState(null);
  const SR = useSpeechRecognition();

  function resetForm() { setForm({ id: uid(), datetime: formatDateInputValue(new Date()), situation: "", place: "", people: "", thoughts: "", emotions: [], intensity: 5, actions: "", notes: "" }); }
  function handleChange(e) { const { name, value } = e.target; setForm((f) => ({ ...f, [name]: name === "intensity" ? Number(value) : value })); }
  function toggleEmotion(name) {
    setForm((f) => {
      const has = f.emotions.includes(name);
      if (has) return { ...f, emotions: f.emotions.filter((x) => x !== name) };
      if (f.emotions.length >= 3) { alert("Máximo 3 emociones por registro"); return f; }
      return { ...f, emotions: [...f.emotions, name] };
    });
  }
  function generateCopyText(e) { const txt = buildCopyText(e); setCopyText(txt); navigator.clipboard?.writeText(txt).catch(() => {}); return txt; }
  function addEntry(ev) { ev.preventDefault(); if (!form.emotions.length) return alert("Elige al menos 1 emoción"); const clean = { ...form }; setData((d) => ({ ...d, entries: [{ ...clean }, ...d.entries] })); generateCopyText(clean); resetForm(); }
  function saveAndSend(ev) { ev.preventDefault(); if (!form.emotions.length) return alert("Elige al menos 1 emoción"); const clean = { ...form }; setData((d) => ({ ...d, entries: [{ ...clean }, ...d.entries] })); const txt = generateCopyText(clean); if (navigator.share) { navigator.share({ title: "Registro emocional", text: txt }).catch(() => {}); } else { alert("He copiado el registro. Vuelve al chat y pégalo para que lo valore."); } resetForm(); }
  function deleteEntry(id) { setData((d) => ({ ...d, entries: d.entries.filter((x) => x.id !== id) })); }
  function updateEmotions(newList) { const arr = newList.split(",").map((s) => s.trim()).filter(Boolean); if (arr.length > 0) setData((d) => ({ ...d, emotions: arr })); }
  const filtered = useMemo(() => entries.filter((e) => { if (filters.emotion && !(e.emotions||[]).includes(filters.emotion)) return false; if (filters.dateFrom && new Date(e.datetime) < new Date(filters.dateFrom)) return false; if (filters.dateTo && new Date(e.datetime) > new Date(filters.dateTo)) return false; return true; }), [entries, filters]);

  function exportJSON() { const blob = new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `registro_emociones_${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url); }
  function exportCSV() { const csv = buildCSV(entries); const blob = new Blob([csv], { type: "text/csv" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `registro_emociones_${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(url); }

  function MicButton({ onResult, label }) {
    return (
      <button type="button" className="px-4 py-3 rounded-2xl border text-base active:scale-[0.98]" onClick={() => SR.start((text) => onResult(text))} title={`Dictar ${label}`}>
        🎤
      </button>
    );
  }

  const SafeArea = ({ children }) => (<div className="px-4" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>{children}</div>);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b">
        <SafeArea>
          <div className="h-14 flex items-center justify-between">
            <h1 className="text-xl font-bold">Registro Emocional</h1>
            <div className="flex items-center gap-2">
              <button className="px-3 py-2 rounded-xl border text-sm" onClick={() => setShowGuide(true)}>Guía</button>
              <button className="px-3 py-2 rounded-xl bg-black text-white text-sm" onClick={() => { if (confirm("¿Borrar todos los registros?")) { setData((d) => ({ ...d, entries: [] })); } }}>Vaciar</button>
            </div>
          </div>
        </SafeArea>
      </header>

      <main className="pb-28">
        <SafeArea>
          <section className="bg-white rounded-2xl shadow p-4 space-y-2 mt-4">
            <h2 className="font-semibold">Emociones disponibles</h2>
            <p className="text-sm text-gray-600">Edita la lista separada por comas.</p>
            <textarea className="w-full border rounded-2xl p-3 text-base" rows={2} defaultValue={emotions.join(", ")} onBlur={(e) => updateEmotions(e.target.value)} />
          </section>

          <form className="bg-white rounded-2xl shadow p-4 space-y-4 mt-4">
            <h2 className="font-semibold">Nuevo registro</h2>

            <label className="flex flex-col text-base gap-2">
              <span>Fecha y hora</span>
              <input type="datetime-local" name="datetime" value={form.datetime} onChange={handleChange} className="border rounded-2xl p-3" required />
            </label>

            <div className="flex flex-col text-base gap-2">
              <span>Emociones (máx. 3)</span>
              <div className="flex flex-wrap gap-2">
                {emotions.map((name) => {
                  const active = form.emotions.includes(name);
                  return (
                    <button key={name} type="button" aria-pressed={active} className={`px-4 py-3 rounded-2xl border text-base active:scale-[0.98] ${active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-900'}`} onClick={() => toggleEmotion(name)}>{name}</button>
                  );
                })}
              </div>
              {!form.emotions.length && (<span className="text-sm text-red-600">Elige al menos 1 emoción</span>)}
            </div>

            <label className="flex flex-col text-base gap-2">
              <span>Lugar</span>
              <input type="text" name="place" value={form.place} onChange={handleChange} className="border rounded-2xl p-3" placeholder="¿Dónde ocurrió?" autoComplete="off" autoCapitalize="sentences" />
            </label>

            <label className="flex flex-col text-base gap-2">
              <span>Personas implicadas</span>
              <div className="flex gap-2">
                <input type="text" name="people" value={form.people} onChange={handleChange} className="border rounded-2xl p-3 w-full" placeholder="Nombres o relación" autoComplete="off" autoCapitalize="sentences" />
                <MicButton label="personas" onResult={(t) => setForm((f) => ({ ...f, people: (f.people ? f.people + " " : "") + t }))} />
              </div>
            </label>

            <label className="flex flex-col text-base gap-2">
              <span>Situación</span>
              <div className="flex gap-2">
                <textarea name="situation" value={form.situation} onChange={handleChange} className="border rounded-2xl p-3 w-full" rows={3} placeholder="Describe brevemente lo que pasó" autoCapitalize="sentences" />
                <MicButton label="situación" onResult={(t) => setForm((f) => ({ ...f, situation: (f.situation ? f.situation + " " : "") + t }))} />
              </div>
            </label>

            <label className="flex flex-col text-base gap-2">
              <span>Pensamientos</span>
              <div className="flex gap-2">
                <textarea name="thoughts" value={form.thoughts} onChange={handleChange} className="border rounded-2xl p-3 w-full" rows={3} placeholder="¿Qué pasó por tu mente?" autoCapitalize="sentences" />
                <MicButton label="pensamientos" onResult={(t) => setForm((f) => ({ ...f, thoughts: (f.thoughts ? f.thoughts + " " : "") + t }))} />
              </div>
            </label>

            <label className="flex flex-col text-base gap-2">
              <span>Conducta</span>
              <div className="flex gap-2">
                <textarea name="actions" value={form.actions} onChange={handleChange} className="border rounded-2xl p-3 w-full" rows={3} placeholder="¿Qué hiciste o dijiste?" autoCapitalize="sentences" />
                <MicButton label="conducta" onResult={(t) => setForm((f) => ({ ...f, actions: (f.actions ? f.actions + " " : "") + t }))} />
              </div>
            </label>

            <label className="flex flex-col text-base gap-2">
              <span>Notas</span>
              <div className="flex gap-2">
                <textarea name="notes" value={form.notes} onChange={handleChange} className="border rounded-2xl p-3 w-full" rows={3} placeholder="Desencadenantes, señales físicas, etc." autoCapitalize="sentences" />
                <MicButton label="notas" onResult={(t) => setForm((f) => ({ ...f, notes: (f.notes ? f.notes + " " : "") + t }))} />
              </div>
            </label>

            <label className="flex flex-col text-base gap-2">
              <span>Intensidad (0-10)</span>
              <input type="range" name="intensity" min={0} max={10} value={form.intensity} onChange={handleChange} />
              <div className="flex gap-2">
                {[0,2,5,8,10].map((n) => (
                  <button key={n} type="button" className={`px-4 py-2 rounded-2xl border text-base ${form.intensity===n ? 'bg-blue-600 text-white border-blue-600' : 'bg-white'}`} onClick={() => setForm((f) => ({ ...f, intensity: n }))}>{n}</button>
                ))}
              </div>
            </label>
          </form>

          <section className="bg-white rounded-2xl shadow p-4 space-y-3 mt-4">
            <h2 className="font-semibold">Registros guardados</h2>
            <div className="flex flex-wrap gap-2 mb-2">
              <button className={`px-3 py-2 rounded-xl border text-sm ${!filters.emotion ? 'bg-blue-600 text-white border-blue-600' : 'bg-white'}`} onClick={(e) => { e.preventDefault(); setFilters((f) => ({ ...f, emotion: '' })); }}>Todas</button>
              {emotions.map((name) => { const active = filters.emotion === name; return (<button key={name} className={`px-3 py-2 rounded-xl border text-sm ${active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-800'}`} onClick={(ev) => { ev.preventDefault(); setFilters((f) => ({ ...f, emotion: active ? '' : name })); }}>{name}</button>); })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="date" className="border rounded-2xl p-3" value={filters.dateFrom} onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))} />
              <input type="date" className="border rounded-2xl p-3" value={filters.dateTo} onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))} />
            </div>
            <button className="mt-2 px-3 py-2 rounded-xl bg-gray-200" onClick={(e) => { e.preventDefault(); setFilters({ emotion: '', dateFrom: '', dateTo: '' }); }}>Quitar filtros</button>
            <ul className="divide-y">
              {filtered.length === 0 && (<li className="p-3 text-sm text-gray-500">No hay registros aún.</li>)}
              {filtered.map((e) => (
                <li key={e.id} className="py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm text-gray-500">{new Date(e.datetime).toLocaleString()}</div>
                      <div className="font-medium">{(e.emotions||[]).join(", ")} <span className="text-gray-500">· {e.intensity}/10</span></div>
                      <div className="text-sm mt-1"><span className="font-semibold">Situación:</span> {e.situation || "—"}</div>
                      {e.place && <div className="text-sm mt-1"><span className="font-semibold">Lugar:</span> {e.place}</div>}
                      {e.people && <div className="text-sm mt-1"><span className="font-semibold">Personas:</span> {e.people}</div>}
                      {e.thoughts && <div className="text-sm mt-1"><span className="font-semibold">Pensamientos:</span> {e.thoughts}</div>}
                      {e.actions && <div className="text-sm mt-1"><span className="font-semibold">Conducta:</span> {e.actions}</div>}
                      {e.notes && <div className="text-sm mt-1"><span className="font-semibold">Notas:</span> {e.notes}</div>}
                    </div>
                    <div className="flex-none flex gap-2">
                      <button className="px-3 py-2 rounded-xl bg-gray-200 text-sm" onClick={() => { const txt = buildCopyText(e); navigator.clipboard?.writeText(txt).catch(() => {}); }}>Copiar</button>
                      <button className="px-3 py-2 rounded-xl bg-red-600 text-white text-sm" onClick={() => deleteEntry(e.id)}>Borrar</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </SafeArea>
      </main>

      <footer className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t">
        <SafeArea>
          <div className="h-16 flex items-center gap-3">
            <button onClick={addEntry} className="flex-1 h-12 rounded-2xl bg-blue-600 text-white text-base active:scale-[0.98]">Guardar</button>
            <button onClick={saveAndSend} className="flex-1 h-12 rounded-2xl bg-emerald-600 text-white text-base active:scale-[0.98]">Guardar y enviar</button>
            <button onClick={exportJSON} className="h-12 px-4 rounded-2xl border text-base active:scale-[0.98]">JSON</button>
            <button onClick={exportCSV} className="h-12 px-4 rounded-2xl border text-base active:scale-[0.98]">CSV</button>
          </div>
        </SafeArea>
      </footer>

      {showGuide && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50" onClick={() => setShowGuide(false)}>
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold">Guía de emociones</h3>
              <button className="px-3 py-1 rounded-xl border" onClick={() => setShowGuide(false)}>Cerrar</button>
            </div>
            {!guideEmotion && (
              <div className="flex flex-wrap gap-2 mb-4">
                {emotions.map((name) => (
                  <button key={name} className="px-3 py-2 rounded-xl border text-sm" onClick={() => setGuideEmotion(name)}>{name}</button>
                ))}
              </div>
            )}
            <div className="space-y-2">
              {guideEmotion ? (
                <div>
                  <div className="text-sm text-gray-500 mb-2">{guideEmotion}</div>
                  <div className="text-sm"><span className="font-semibold">Descripción:</span> {EMOTION_GUIDE[guideEmotion]?.desc || "—"}</div>
                  <div className="text-sm"><span className="font-semibold">Ejemplo:</span> {EMOTION_GUIDE[guideEmotion]?.ejemplo || "—"}</div>
                  <div className="mt-3 flex gap-2">
                    <button className="px-3 py-2 rounded-xl border" onClick={() => setGuideEmotion(null)}>Volver</button>
                    <button className="px-3 py-2 rounded-xl bg-blue-600 text-white" onClick={() => { const already = form.emotions.includes(guideEmotion); if (!already && form.emotions.length < 3) { setForm((f)=>({ ...f, emotions: [...f.emotions, guideEmotion] })); } setShowGuide(false); }}>Usar esta emoción</button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-600">Toca una emoción para ver su descripción y un caso de ejemplo.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
