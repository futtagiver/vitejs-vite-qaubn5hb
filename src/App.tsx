import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from 'firebase/firestore';
import {
  CheckCircle2,
  Circle,
  Plus,
  Calendar as CalendarIcon,
  LayoutDashboard,
  FolderKanban,
  StickyNote,
  Briefcase,
  Video,
  Heart,
  Film,
  Mic,
  Palette,
  Music,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  Bell,
  Upload,
  FileText,
  Download,
  Search,
  Coffee,
  SkipForward,
  Trash2,
  Edit3,
  Star,
  Clock,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Check,
  X,
  ArrowRight,
  Cloud,
  CloudOff
} from 'lucide-react';

// --- CONFIGURAZIONE FIREBASE (SINCRONIZZAZIONE MAC & IPHONE) ---
const firebaseConfig =
  typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'agenda-focus-os';

let app = null;
let auth = null;
let db = null;

if (firebaseConfig) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (err) {
    console.error('Errore init Firebase:', err);
  }
}

// --- LE 7 MACRO-AREE ---
const CATEGORIES = {
  film: {
    id: 'film',
    label: 'Film',
    shortLabel: 'Film',
    icon: Film,
    badgeLight: 'bg-violet-50 text-violet-700 border-violet-200',
    badgeDark: 'dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/60',
    dot: 'bg-violet-500',
    ring: 'ring-violet-500/30'
  },
  youtube: {
    id: 'youtube',
    label: 'YouTube & Twitch',
    shortLabel: 'YT & Twitch',
    icon: Video,
    badgeLight: 'bg-rose-50 text-rose-700 border-rose-200',
    badgeDark: 'dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60',
    dot: 'bg-rose-500',
    ring: 'ring-rose-500/30'
  },
  standup: {
    id: 'standup',
    label: 'Stand-up comedy',
    shortLabel: 'Stand-up',
    icon: Mic,
    badgeLight: 'bg-amber-50 text-amber-800 border-amber-200',
    badgeDark: 'dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    dot: 'bg-amber-500',
    ring: 'ring-amber-500/30'
  },
  disegno: {
    id: 'disegno',
    label: 'Disegno / Fumetto / Illustrazione',
    shortLabel: 'Disegno',
    icon: Palette,
    badgeLight: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
    badgeDark: 'dark:bg-fuchsia-950/60 dark:text-fuchsia-300 dark:border-fuchsia-800/60',
    dot: 'bg-fuchsia-500',
    ring: 'ring-fuchsia-500/30'
  },
  musica: {
    id: 'musica',
    label: 'Musica',
    shortLabel: 'Musica',
    icon: Music,
    badgeLight: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    badgeDark: 'dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800/60',
    dot: 'bg-cyan-500',
    ring: 'ring-cyan-500/30'
  },
  lavoro: {
    id: 'lavoro',
    label: 'Lavoro',
    shortLabel: 'Lavoro',
    icon: Briefcase,
    badgeLight: 'bg-blue-50 text-blue-700 border-blue-200',
    badgeDark: 'dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/60',
    dot: 'bg-blue-500',
    ring: 'ring-blue-500/30'
  },
  privato: {
    id: 'privato',
    label: 'Vita privata',
    shortLabel: 'Privato',
    icon: Heart,
    badgeLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    badgeDark: 'dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
    dot: 'bg-emerald-500',
    ring: 'ring-emerald-500/30'
  }
};

const DURATION_PRESETS = [15, 25, 30, 45, 60, 90];

const SLOTS = {
  mattina: { id: 'mattina', label: 'Mattina', range: '07:00 – 13:00' },
  pomeriggio: { id: 'pomeriggio', label: 'Pomeriggio', range: '13:00 – 19:00' },
  sera: { id: 'sera', label: 'Sera & Offline', range: '19:00 – 23:30' }
};

const PRIORITIES = {
  alta: {
    id: 'alta',
    label: 'Alta',
    color: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900/50'
  },
  media: {
    id: 'media',
    label: 'Media',
    color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900/50'
  },
  bassa: {
    id: 'bassa',
    label: 'Bassa',
    color: 'text-slate-600 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700'
  }
};

// --- FUNZIONI DATA & UTILITÀ ---
const getLocalISODate = (dateObj = new Date()) => {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const addDaysToISO = (isoStr, days) => {
  const [y, m, d] = isoStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return getLocalISODate(dt);
};

const formatItalianDate = (isoStr) => {
  if (!isoStr) return '';
  const [y, m, d] = isoStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
};

const getWeekDays = (anchorISO) => {
  const [y, m, d] = anchorISO.split('-').map(Number);
  const anchor = new Date(y, m - 1, d);
  const dayOfWeek = anchor.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMonday);

  return Array.from({ length: 7 }, (_, idx) => {
    const current = new Date(monday);
    current.setDate(monday.getDate() + idx);
    return {
      iso: getLocalISODate(current),
      dayShort: current.toLocaleDateString('it-IT', { weekday: 'short' }),
      dayNum: current.getDate(),
      monthShort: current.toLocaleDateString('it-IT', { month: 'short' })
    };
  });
};

const formatSecondsClock = (totalSeconds) => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const estimateStageMinutes = (text) => {
  const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return { words: 0, minutes: 5 };
  const mins = Math.max(1, Math.round(words / 130));
  return { words, minutes: mins };
};

// --- MOTORE AUDIO WEB API (SAFARI MAC & IPHONE) ---
let sharedAudioCtx = null;

const unlockAudioContext = () => {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
};

const playTimerChime = (type = 'end') => {
  try {
    const ctx = unlockAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes =
      type === 'test'
        ? [523.25, 659.25, 783.99]
        : [587.33, 739.99, 880, 1174.66, 880, 1174.66];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);

      gain.gain.setValueAtTime(0.001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.28, now + idx * 0.22 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.48);
    });
  } catch (e) {
    console.warn('Audio non riproducibile:', e);
  }
};

// --- PARSER IMPORTAZIONE FILE (.PAGES, .TXT, .MD, .RTF) ---
const stripRtfText = (rtf) => {
  return rtf
    .replace(/\\par[d]?/g, '\n')
    .replace(/\{\*?\\[^{}]+}|[{}]|\\\n?[A-Za-z]+\n?(?:-?\d+)?[ ]?/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const extractReadableTextFromBinary = (uint8Array) => {
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const raw = decoder.decode(uint8Array);
  const cleaned = raw.replace(
    /[^\x09\x0A\x0D\x20-\x7E\u00C0-\u024F\u2018-\u201F\u2026]/g,
    '\n'
  );
  const lines = cleaned
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => {
      if (line.length < 4) return false;
      if (
        /^(TSWP|TSA|TSD|TSK|SFWP|NSObject|Apple|Pages|Index\/|QuickLook|Metadata|bplist|http:|xmlns)/i.test(
          line
        )
      ) {
        return false;
      }
      const letters = (line.match(/[a-zA-ZÀ-ÿ]/g) || []).length;
      return letters >= Math.max(4, line.length * 0.55);
    });

  const uniqueLines = [];
  for (const l of lines) {
    if (uniqueLines[uniqueLines.length - 1] !== l) {
      uniqueLines.push(l);
    }
  }
  return uniqueLines.join('\n\n').trim();
};

const parseImportedDocument = async (file) => {
  const fileName = file.name || 'Documento';
  const ext = fileName.split('.').pop().toLowerCase();

  if (ext === 'txt' || ext === 'md' || ext === 'markdown') {
    const text = await file.text();
    return text.trim();
  }

  if (ext === 'rtf') {
    const raw = await file.text();
    return stripRtfText(raw);
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (bytes[0] === 0x50 && bytes[1] === 0x4b && typeof DecompressionStream !== 'undefined') {
    try {
      const view = new DataView(buffer);
      let offset = 0;
      const extractedChunks = [];

      while (offset + 30 < bytes.length) {
        const sig = view.getUint32(offset, true);
        if (sig !== 0x04034b50) break;

        const compression = view.getUint16(offset + 8, true);
        const compressedSize = view.getUint32(offset + 18, true);
        const nameLen = view.getUint16(offset + 26, true);
        const extraLen = view.getUint16(offset + 28, true);

        const nameBytes = bytes.slice(offset + 30, offset + 30 + nameLen);
        const entryName = new TextDecoder().decode(nameBytes);
        const dataStart = offset + 30 + nameLen + extraLen;
        const dataEnd = dataStart + compressedSize;

        if (compressedSize > 0 && dataEnd <= bytes.length) {
          const isInteresting =
            entryName.endsWith('.iwa') ||
            entryName.endsWith('.xml') ||
            entryName.includes('Document');

          if (isInteresting) {
            const slice = bytes.slice(dataStart, dataEnd);
            if (compression === 0) {
              extractedChunks.push(extractReadableTextFromBinary(slice));
            } else if (compression === 8) {
              try {
                const ds = new DecompressionStream('deflate-raw');
                const writer = ds.writable.getWriter();
                writer.write(slice);
                writer.close();
                const decompressedBuf = await new Response(ds.readable).arrayBuffer();
                extractedChunks.push(
                  extractReadableTextFromBinary(new Uint8Array(decompressedBuf))
                );
              } catch {
                // Ignora chunk non decompressibili
              }
            }
          }
          offset = dataEnd;
        } else {
          break;
        }
      }

      const combined = extractedChunks.filter(Boolean).join('\n\n').trim();
      if (combined.length > 20) {
        return combined;
      }
    } catch (err) {
      console.warn('Fallback lettura binaria .pages:', err);
    }
  }

  return extractReadableTextFromBinary(bytes);
};

// --- DATI INIZIALI DI ESEMPIO ---
const getInitialSeedTasks = (todayStr, tomorrowStr) => [
  {
    title: 'Pubblicazione video-analisi critica (45 min)',
    category: 'youtube',
    date: todayStr,
    slot: 'pomeriggio',
    time: '14:00',
    durationMinutes: 45,
    priority: 'alta',
    isTop3: true,
    completed: false,
    notes: 'Controllare capitoli, commento fissato e schermata finale.'
  },
  {
    title: 'Prove scaletta routine Stand-up (blocco 10 min)',
    category: 'standup',
    date: todayStr,
    slot: 'mattina',
    time: '11:00',
    durationMinutes: 30,
    priority: 'alta',
    isTop3: true,
    completed: false,
    notes: 'Provare i tempi delle pause e le punchline ad alta voce.'
  },
  {
    title: 'Inviare sollecito amministrativo cliente',
    category: 'lavoro',
    date: todayStr,
    slot: 'mattina',
    time: '10:00',
    durationMinutes: 20,
    priority: 'alta',
    isTop3: true,
    completed: false,
    notes: 'Allega riepilogo scadenza e riferimenti pagamento.'
  },
  {
    title: 'Allenamento + stacco totale dagli schermi',
    category: 'privato',
    date: todayStr,
    slot: 'sera',
    time: '19:30',
    durationMinutes: 60,
    priority: 'media',
    isTop3: false,
    completed: false,
    notes: 'Niente notifiche social o analytics dopo cena.'
  },
  {
    title: 'Sopralluogo location e appunti regia corto',
    category: 'film',
    date: tomorrowStr,
    slot: 'mattina',
    time: '10:30',
    durationMinutes: 90,
    priority: 'alta',
    isTop3: true,
    completed: false,
    notes: 'Portare camera per test inquadrature e luce naturale.'
  }
];

export default function App() {
  const todayISO = useMemo(() => getLocalISODate(new Date()), []);
  const tomorrowISO = useMemo(() => addDaysToISO(todayISO, 1), [todayISO]);

  // Autenticazione & Sync
  const [user, setUser] = useState(null);
  const [isSyncing, setIsSyncing] = useState(Boolean(firebaseConfig));

  // Dati principali
  const [tasks, setTasks] = useState([]);
  const [notes, setNotes] = useState([]);

  // Navigazione e Filtri UI
  const [activeTab, setActiveTab] = useState('oggi');
  const [selectedDateISO, setSelectedDateISO] = useState(todayISO);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('tutte');
  const [selectedDashboardCategory, setSelectedDashboardCategory] = useState('tutte');
  const [darkMode, setDarkMode] = useState(false);

  // Modali & Toast
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Form Appuntamento
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('lavoro');
  const [formDate, setFormDate] = useState(todayISO);
  const [formSlot, setFormSlot] = useState('mattina');
  const [formTime, setFormTime] = useState('');
  const [formDurationMinutes, setFormDurationMinutes] = useState(30);
  const [formPriority, setFormPriority] = useState('media');
  const [formIsTop3, setFormIsTop3] = useState(false);
  const [formNotes, setFormNotes] = useState('');

  // Timer Integrato
  const [activeTimer, setActiveTimer] = useState(null);
  const [timerAlarmModal, setTimerAlarmModal] = useState(null);

  // Note, Routine & Importazione Pages
  const [quickNoteTitle, setQuickNoteTitle] = useState('');
  const [quickNoteText, setQuickNoteText] = useState('');
  const [quickNoteCategory, setQuickNoteCategory] = useState('standup');
  const [noteCategoryFilter, setNoteCategoryFilter] = useState('tutte');
  const [noteSearchQuery, setNoteSearchQuery] = useState('');
  const [editingNote, setEditingNote] = useState(null);
  const [isImportingFile, setIsImportingFile] = useState(false);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // --- 1. AUTENTICAZIONE FIREBASE ---
  useEffect(() => {
    if (!auth) {
      setIsSyncing(false);
      setTasks(
        getInitialSeedTasks(todayISO, tomorrowISO).map((t, i) => ({
          id: `local-${i}`,
          ...t
        }))
      );
      return;
    }

    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Errore auth:', err);
        setIsSyncing(false);
      }
    };

    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) setIsSyncing(false);
    });

    return () => unsubscribe();
  }, [todayISO, tomorrowISO]);

  // --- 2. LISTENER REAL-TIME FIRESTORE ---
  useEffect(() => {
    if (!user || !db) return;

    const tasksRef = collection(db, 'artifacts', appId, 'users', user.uid, 'tasks');
    const notesRef = collection(db, 'artifacts', appId, 'users', user.uid, 'notes');

    const unsubTasks = onSnapshot(
      tasksRef,
      async (snapshot) => {
        const fetched = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (fetched.length === 0 && !sessionStorage.getItem(`seeded_${user.uid}`)) {
          sessionStorage.setItem(`seeded_${user.uid}`, 'true');
          const seeds = getInitialSeedTasks(todayISO, tomorrowISO);
          for (const item of seeds) {
            await addDoc(tasksRef, { ...item, createdAt: Date.now() });
          }
          return;
        }
        setTasks(fetched);
        setIsSyncing(false);
      },
      (err) => {
        console.error('Errore lettura tasks:', err);
        setIsSyncing(false);
      }
    );

    const unsubNotes = onSnapshot(
      notesRef,
      (snapshot) => {
        const fetchedNotes = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setNotes(fetchedNotes);
      },
      (err) => console.error('Errore lettura notes:', err)
    );

    return () => {
      unsubTasks();
      unsubNotes();
    };
  }, [user, todayISO, tomorrowISO]);

  // --- 3. COUNTDOWN TIMER ---
  useEffect(() => {
    if (!activeTimer || !activeTimer.isRunning) return;

    const interval = setInterval(() => {
      setActiveTimer((prev) => {
        if (!prev || !prev.isRunning) return prev;
        if (prev.remainingSeconds <= 1) {
          playTimerChime('end');
          if (
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification(
                prev.isBreak ? 'Pausa terminata!' : `Tempo scaduto: ${prev.title}`,
                {
                  body: prev.isBreak
                    ? 'Pronto a ripartire con il prossimo blocco.'
                    : 'Passa alla prossima attività o prenditi una pausa.'
                }
              );
            } catch {
              // Ignora su Safari mobile senza PWA
            }
          }
          setTimerAlarmModal({
            taskId: prev.taskId,
            title: prev.title,
            category: prev.category,
            isBreak: Boolean(prev.isBreak)
          });
          return null;
        }
        return {
          ...prev,
          remainingSeconds: prev.remainingSeconds - 1
        };
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [activeTimer]);

  // --- DATI DERIVATI ---
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Buongiorno';
    if (hour < 18) return 'Buon pomeriggio';
    return 'Buonasera';
  }, []);

  const selectedDayTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.date !== selectedDateISO) return false;
      if (selectedDashboardCategory !== 'tutte' && t.category !== selectedDashboardCategory) {
        return false;
      }
      return true;
    });
  }, [tasks, selectedDateISO, selectedDashboardCategory]);

  const top3Tasks = useMemo(() => {
    return selectedDayTasks.filter((t) => t.isTop3);
  }, [selectedDayTasks]);

  const regularTasksBySlot = useMemo(() => {
    const sortFn = (a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.time && b.time) return a.time.localeCompare(b.time);
      if (a.time) return -1;
      if (b.time) return 1;
      return 0;
    };
    return {
      mattina: selectedDayTasks.filter((t) => !t.isTop3 && t.slot === 'mattina').sort(sortFn),
      pomeriggio: selectedDayTasks.filter((t) => !t.isTop3 && t.slot === 'pomeriggio').sort(sortFn),
      sera: selectedDayTasks.filter((t) => !t.isTop3 && t.slot === 'sera').sort(sortFn)
    };
  }, [selectedDayTasks]);

  const completionStats = useMemo(() => {
    const total = selectedDayTasks.length;
    const done = selectedDayTasks.filter((t) => t.completed).length;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);
    return { total, done, percent };
  }, [selectedDayTasks]);

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      if (noteCategoryFilter !== 'tutte' && n.category !== noteCategoryFilter) return false;
      if (noteSearchQuery.trim()) {
        const q = noteSearchQuery.toLowerCase();
        const inTitle = (n.title || '').toLowerCase().includes(q);
        const inContent = (n.content || '').toLowerCase().includes(q);
        return inTitle || inContent;
      }
      return true;
    });
  }, [notes, noteCategoryFilter, noteSearchQuery]);

  const weekDays = useMemo(() => getWeekDays(selectedDateISO), [selectedDateISO]);

  // --- CONTROLLI TIMER ---
  const handleStartTaskTimer = (task) => {
    unlockAudioContext();
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      Notification.requestPermission().catch(() => {});
    }

    if (activeTimer && activeTimer.taskId === task.id && !activeTimer.isBreak) {
      setActiveTimer((prev) => ({ ...prev, isRunning: !prev.isRunning }));
      return;
    }

    const mins = Number(task.durationMinutes) > 0 ? Number(task.durationMinutes) : 30;
    const totalSecs = mins * 60;
    setActiveTimer({
      taskId: task.id,
      title: task.title,
      category: task.category,
      totalSeconds: totalSecs,
      remainingSeconds: totalSecs,
      isRunning: true,
      isBreak: false
    });
    showToast(`Timer avviato: ${mins} min per "${task.title}"`);
  };

  const handleStartBreakTimer = (minutes = 5) => {
    unlockAudioContext();
    setTimerAlarmModal(null);
    const totalSecs = minutes * 60;
    setActiveTimer({
      taskId: `break-${Date.now()}`,
      title: `Pausa Rigenerante (${minutes} min)`,
      category: 'privato',
      totalSeconds: totalSecs,
      remainingSeconds: totalSecs,
      isRunning: true,
      isBreak: true
    });
    showToast(`Pausa di ${minutes} minuti avviata`);
  };

  const handleAddExtraMinutes = (extraMins = 5) => {
    setActiveTimer((prev) => {
      if (!prev) return prev;
      const addSecs = extraMins * 60;
      return {
        ...prev,
        totalSeconds: prev.totalSeconds + addSecs,
        remainingSeconds: prev.remainingSeconds + addSecs,
        isRunning: true
      };
    });
    showToast(`+${extraMins} minuti aggiunti al timer`);
  };

  const handleCompleteAndNextTask = async (completedTaskId) => {
    setTimerAlarmModal(null);
    const finishedTask = tasks.find((t) => t.id === completedTaskId);
    if (finishedTask && !finishedTask.completed) {
      await toggleTaskComplete(finishedTask);
    }

    const nextTask = selectedDayTasks.find((t) => !t.completed && t.id !== completedTaskId);
    if (nextTask) {
      handleStartTaskTimer(nextTask);
    } else {
      showToast('Attività completata! Nessun altro impegno in coda oggi.');
    }
  };

  // --- CRUD APPUNTAMENTI ---
  const openCreateModal = (defaults = {}) => {
    setEditingTask(null);
    setFormTitle(defaults.title || '');
    setFormCategory(defaults.category || 'lavoro');
    setFormDate(defaults.date || selectedDateISO || todayISO);
    setFormSlot(defaults.slot || 'mattina');
    setFormTime(defaults.time || '');
    setFormDurationMinutes(defaults.durationMinutes || 30);
    setFormPriority(defaults.priority || 'media');
    setFormIsTop3(Boolean(defaults.isTop3));
    setFormNotes(defaults.notes || '');
    setIsModalOpen(true);
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    setFormTitle(task.title || '');
    setFormCategory(task.category || 'lavoro');
    setFormDate(task.date || todayISO);
    setFormSlot(task.slot || 'mattina');
    setFormTime(task.time || '');
    setFormDurationMinutes(Number(task.durationMinutes) || 30);
    setFormPriority(task.priority || 'media');
    setFormIsTop3(Boolean(task.isTop3));
    setFormNotes(task.notes || '');
    setIsModalOpen(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const existingTop3ForDate = tasks.filter(
      (t) => t.date === formDate && t.isTop3 && (!editingTask || t.id !== editingTask.id)
    );
    let finalTop3 = formIsTop3;
    if (formIsTop3 && existingTop3ForDate.length >= 3) {
      finalTop3 = false;
      showToast('Hai già 3 Top Priorità per questa data (salvato come impegno normale).');
    }

    const payload = {
      title: formTitle.trim(),
      category: formCategory,
      date: formDate,
      slot: formSlot,
      time: formTime.trim(),
      durationMinutes: Math.max(1, Number(formDurationMinutes) || 30),
      priority: formPriority,
      isTop3: finalTop3,
      notes: formNotes.trim()
    };

    setIsModalOpen(false);

    try {
      if (user && db) {
        if (editingTask) {
          const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'tasks', editingTask.id);
          await updateDoc(ref, payload);
          showToast('Impegno aggiornato');
        } else {
          const ref = collection(db, 'artifacts', appId, 'users', user.uid, 'tasks');
          await addDoc(ref, { ...payload, completed: false, createdAt: Date.now() });
          showToast('Nuovo impegno salvato');
        }
      } else {
        if (editingTask) {
          setTasks((prev) =>
            prev.map((t) => (t.id === editingTask.id ? { ...t, ...payload } : t))
          );
        } else {
          setTasks((prev) => [
            ...prev,
            { id: crypto.randomUUID(), ...payload, completed: false, createdAt: Date.now() }
          ]);
        }
      }
    } catch (err) {
      console.error('Errore salvataggio:', err);
      showToast('Errore durante il salvataggio');
    }
  };

  const toggleTaskComplete = async (task) => {
    const updatedCompleted = !task.completed;
    try {
      if (user && db) {
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'tasks', task.id);
        await updateDoc(ref, { completed: updatedCompleted });
      } else {
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? { ...t, completed: updatedCompleted } : t))
        );
      }
    } catch (err) {
      console.error('Errore aggiornamento stato:', err);
    }
  };

  const toggleTaskTop3 = async (task) => {
    if (!task.isTop3) {
      const currentTop3Count = tasks.filter((t) => t.date === task.date && t.isTop3).length;
      if (currentTop3Count >= 3) {
        showToast('Puoi fissare massimo 3 Priorità Top per giorno');
        return;
      }
    }
    try {
      if (user && db) {
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'tasks', task.id);
        await updateDoc(ref, { isTop3: !task.isTop3 });
      } else {
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? { ...t, isTop3: !t.isTop3 } : t))
        );
      }
    } catch (err) {
      console.error('Errore toggle Top 3:', err);
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      if (user && db) {
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'tasks', taskId);
        await deleteDoc(ref);
      } else {
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
      }
      showToast('Impegno eliminato');
    } catch (err) {
      console.error('Errore eliminazione:', err);
    }
  };

  const moveTaskDate = async (task, newDateISO) => {
    try {
      if (user && db) {
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'tasks', task.id);
        await updateDoc(ref, { date: newDateISO });
      } else {
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? { ...t, date: newDateISO } : t))
        );
      }
      showToast(`Spostato al ${formatItalianDate(newDateISO)}`);
    } catch (err) {
      console.error('Errore spostamento data:', err);
    }
  };

  // --- CRUD NOTE & IMPORTAZIONE PAGES ---
  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!quickNoteText.trim() && !quickNoteTitle.trim()) return;
    const derivedTitle =
      quickNoteTitle.trim() ||
      quickNoteText.trim().split('\n')[0].slice(0, 60) ||
      'Nota senza titolo';

    const payload = {
      title: derivedTitle,
      content: quickNoteText.trim(),
      category: quickNoteCategory,
      sourceType: 'manuale',
      createdAt: Date.now()
    };
    setQuickNoteTitle('');
    setQuickNoteText('');
    try {
      if (user && db) {
        const ref = collection(db, 'artifacts', appId, 'users', user.uid, 'notes');
        await addDoc(ref, payload);
        showToast('Nota / Routine salvata e sincronizzata');
      } else {
        setNotes((prev) => [{ id: crypto.randomUUID(), ...payload }, ...prev]);
      }
    } catch (err) {
      console.error('Errore aggiunta nota:', err);
    }
  };

  const handleUpdateNote = async (e) => {
    e.preventDefault();
    if (!editingNote) return;
    const payload = {
      title: (editingNote.title || 'Nota').trim(),
      content: (editingNote.content || '').trim(),
      category: editingNote.category || 'standup'
    };
    try {
      if (user && db) {
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'notes', editingNote.id);
        await updateDoc(ref, payload);
        showToast('Nota aggiornata');
      } else {
        setNotes((prev) =>
          prev.map((n) => (n.id === editingNote.id ? { ...n, ...payload } : n))
        );
      }
      setEditingNote(null);
    } catch (err) {
      console.error('Errore aggiornamento nota:', err);
    }
  };

  const handleFileImport = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsImportingFile(true);
    let importedCount = 0;

    try {
      for (const file of files) {
        const extractedText = await parseImportedDocument(file);
        const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
        const ext = file.name.split('.').pop().toLowerCase();

        const payload = {
          title: cleanTitle,
          content:
            extractedText ||
            'File importato. Se il documento Pages era protetto, incolla qui il testo dal tuo Mac/iPhone.',
          category: quickNoteCategory,
          sourceType: ext === 'pages' ? 'Apple Pages' : ext.toUpperCase(),
          createdAt: Date.now()
        };

        if (user && db) {
          const ref = collection(db, 'artifacts', appId, 'users', user.uid, 'notes');
          await addDoc(ref, payload);
        } else {
          setNotes((prev) => [{ id: crypto.randomUUID(), ...payload }, ...prev]);
        }
        importedCount += 1;
      }
      showToast(
        importedCount === 1
          ? `Importato "${files[0].name}" in Note & Routine`
          : `Importati ${importedCount} file in Note & Routine`
      );
    } catch (err) {
      console.error('Errore importazione file:', err);
      showToast('Errore nella lettura del file selezionato');
    } finally {
      setIsImportingFile(false);
      e.target.value = '';
    }
  };

  const handleExportNotesBackup = () => {
    const exportLines = notes.map((n) => {
      const catLabel = (CATEGORIES[n.category] || CATEGORIES.standup).label;
      return `# ${n.title || 'Nota'} [${catLabel}]\n\n${n.content}\n\n---`;
    });
    const blob = new Blob([exportLines.join('\n\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `routine-e-note-${todayISO}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup Markdown scaricato');
  };

  const handleDeleteNote = async (noteId) => {
    try {
      if (user && db) {
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'notes', noteId);
        await deleteDoc(ref);
      } else {
        setNotes((prev) => prev.filter((n) => n.id !== noteId));
      }
    } catch (err) {
      console.error('Errore eliminazione nota:', err);
    }
  };

  const convertNoteToTask = (note) => {
    const est = estimateStageMinutes(note.content);
    const suggestedDuration =
      note.category === 'standup' ? Math.max(15, est.minutes * 2) : 30;
    openCreateModal({
      title: note.title ? `Prove / Lavoro: ${note.title}` : note.content.slice(0, 60),
      category: note.category || 'standup',
      date: todayISO,
      slot: 'mattina',
      durationMinutes: suggestedDuration,
      priority: 'media',
      notes: note.content.slice(0, 400)
    });
  };

  // --- CARD APPUNTAMENTO ---
  const renderTaskCard = (task, compact = false) => {
    const cat = CATEGORIES[task.category] || CATEGORIES.lavoro;
    const CatIcon = cat.icon;
    const prio = PRIORITIES[task.priority] || PRIORITIES.media;
    const duration = Number(task.durationMinutes) || 30;
    const isThisTimerActive = activeTimer && activeTimer.taskId === task.id && !activeTimer.isBreak;

    return (
      <div
        key={task.id}
        className={`group relative rounded-2xl border transition-all duration-200 ${
          isThisTimerActive
            ? 'bg-indigo-50/60 dark:bg-indigo-950/30 border-indigo-400 dark:border-indigo-500 ring-2 ring-indigo-500/20'
            : task.completed
            ? 'bg-slate-50/70 dark:bg-zinc-900/40 border-slate-200/60 dark:border-zinc-800/60 opacity-65'
            : 'bg-white dark:bg-zinc-900 border-slate-200/90 dark:border-zinc-800 shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-zinc-700'
        } ${compact ? 'p-3' : 'p-3.5 sm:p-4'}`}
      >
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => toggleTaskComplete(task)}
            aria-label={task.completed ? 'Segna da fare' : 'Completa attività'}
            className="mt-0.5 shrink-0 text-slate-400 hover:text-indigo-600 dark:text-zinc-500 dark:hover:text-indigo-400 transition-colors p-0.5"
          >
            {task.completed ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            ) : (
              <Circle className="w-5 h-5" />
            )}
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${cat.badgeLight} ${cat.badgeDark}`}
              >
                <CatIcon className="w-3 h-3" />
                {cat.shortLabel}
              </span>

              {task.time && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded-full">
                  <Clock className="w-3 h-3" />
                  {task.time}
                </span>
              )}

              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/50 px-2 py-0.5 rounded-full">
                {duration} min
              </span>

              {task.priority === 'alta' && !task.completed && (
                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${prio.color}`}>
                  Alta
                </span>
              )}
            </div>

            <p
              className={`text-sm sm:text-[15px] font-medium leading-snug break-words ${
                task.completed
                  ? 'line-through text-slate-400 dark:text-zinc-500'
                  : 'text-slate-900 dark:text-zinc-100'
              }`}
            >
              {task.title}
            </p>

            {!compact && task.notes && (
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400 line-clamp-2">
                {task.notes}
              </p>
            )}

            {!task.completed && (
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleStartTaskTimer(task)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold transition-all ${
                    isThisTimerActive && activeTimer.isRunning
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 dark:bg-zinc-800 dark:hover:bg-indigo-950/70 dark:text-zinc-200 dark:hover:text-indigo-300'
                  }`}
                >
                  {isThisTimerActive && activeTimer.isRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      {formatSecondsClock(activeTimer.remainingSeconds)}
                    </>
                  ) : isThisTimerActive ? (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Riprendi ({formatSecondsClock(activeTimer.remainingSeconds)})
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Avvia {duration}m
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => toggleTaskTop3(task)}
              title={task.isTop3 ? 'Rimuovi dalle Top 3' : 'Fissa nelle Top 3'}
              className={`p-1.5 rounded-lg transition-colors ${
                task.isTop3
                  ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/50'
                  : 'text-slate-300 hover:text-amber-500 dark:text-zinc-600 dark:hover:text-amber-400'
              }`}
            >
              <Star className={`w-4 h-4 ${task.isTop3 ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => openEditModal(task)}
              title="Modifica"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <Edit3 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleDeleteTask(task.id)}
              title="Elimina"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:text-zinc-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-[#F7F7F5] dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 transition-colors duration-200 flex flex-col md:flex-row">
        {/* --- SIDEBAR DESKTOP (MAC) --- */}
        <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200/80 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-900/60 backdrop-blur-md p-5 justify-between z-20">
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center font-bold shadow-xs">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h1 className="font-bold text-base tracking-tight leading-none">Focus OS</h1>
                  <span className="text-[11px] text-slate-400 dark:text-zinc-500 font-medium">
                    Mac &amp; iPhone Sync
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors"
                aria-label="Cambia tema"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => openCreateModal()}
              className="w-full mb-5 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              Nuovo Impegno
            </button>

            <nav className="space-y-1">
              {[
                {
                  id: 'oggi',
                  label: 'Oggi & Focus',
                  icon: LayoutDashboard,
                  count: selectedDayTasks.filter((t) => !t.completed).length
                },
                { id: 'settimana', label: 'Settimana', icon: CalendarIcon },
                { id: 'aree', label: '7 Macro-Aree', icon: FolderKanban },
                { id: 'note', label: 'Note, Routine & Pages', icon: StickyNote, count: notes.length }
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      active
                        ? 'bg-slate-900/5 dark:bg-white/10 text-slate-950 dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-zinc-800/70 overflow-y-auto max-h-[38vh]">
              <div className="flex items-center justify-between px-3 mb-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  I Tuoi 7 Ambiti
                </p>
                <button
                  type="button"
                  onClick={() => {
                    unlockAudioContext();
                    playTimerChime('test');
                    showToast('Test suono timer riprodotto');
                  }}
                  className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                >
                  <Volume2 className="w-3 h-3" /> Test Audio
                </button>
              </div>
              <div className="space-y-1">
                {Object.values(CATEGORIES).map((cat) => {
                  const openCount = tasks.filter((t) => t.category === cat.id && !t.completed).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategoryFilter(cat.id);
                        setActiveTab('aree');
                      }}
                      className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${cat.dot}`} />
                        <span className="truncate">{cat.label}</span>
                      </span>
                      <span className="text-slate-400 dark:text-zinc-500 ml-2">{openCount}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/70 dark:border-zinc-800/70 flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500">
            <span className="flex items-center gap-1.5">
              {user ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                  Cloud attivo
                </>
              ) : (
                <>
                  <CloudOff className="w-3.5 h-3.5" />
                  {isSyncing ? 'Connessione...' : 'Locale'}
                </>
              )}
            </span>
            <span>v2.1</span>
          </div>
        </aside>

        {/* --- HEADER MOBILE (IPHONE) --- */}
        <header className="md:hidden sticky top-0 z-20 bg-[#F7F7F5]/90 dark:bg-zinc-950/90 backdrop-blur-md border-b border-slate-200/70 dark:border-zinc-800/70 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-sm block leading-none">Focus OS</span>
              <span className="text-[10px] text-slate-500 dark:text-zinc-400">
                {user ? 'Sincronizzato Mac + iPhone' : 'Agenda Personale'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                unlockAudioContext();
                playTimerChime('test');
                showToast('Suono timer attivo');
              }}
              className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-indigo-600 dark:text-indigo-400"
              aria-label="Test suono timer"
            >
              <Volume2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300"
              aria-label="Cambia tema"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => openCreateModal()}
              className="p-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-zinc-950 shadow-xs"
              aria-label="Nuovo impegno"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* --- BARRA TIMER PERSISTENTE --- */}
        {activeTimer && (
          <div className="fixed bottom-16 md:bottom-5 left-3 right-3 md:left-72 lg:left-80 md:right-6 z-40">
            <div className="max-w-4xl mx-auto rounded-2xl bg-slate-900 dark:bg-zinc-900 text-white border border-slate-700/80 dark:border-indigo-500/50 shadow-2xl p-3 sm:px-5 sm:py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-indigo-400 animate-pulse" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xl sm:text-2xl font-mono font-bold tracking-tight text-indigo-300">
                      {formatSecondsClock(activeTimer.remainingSeconds)}
                    </span>
                    <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-zinc-300">
                      {activeTimer.isBreak
                        ? 'Pausa'
                        : (CATEGORIES[activeTimer.category] || CATEGORIES.lavoro).shortLabel}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-200 truncate">{activeTimer.title}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setActiveTimer((prev) => (prev ? { ...prev, isRunning: !prev.isRunning } : null))
                  }
                  className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  {activeTimer.isRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" /> Pausa
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" /> Riprendi
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleAddExtraMinutes(5)}
                  className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
                >
                  +5m
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveTimer((prev) =>
                      prev ? { ...prev, remainingSeconds: prev.totalSeconds, isRunning: false } : null
                    )
                  }
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-300"
                  title="Reset timer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTimer(null)}
                  className="p-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300"
                  title="Chiudi timer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* --- CONTENUTO PRINCIPALE --- */}
        <main className="flex-1 md:pl-64 lg:pl-72 pb-36 md:pb-24">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 md:pt-8">
            {/* TAB 1: DASHBOARD OGGI */}
            {activeTab === 'oggi' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
                      {selectedDateISO === todayISO
                        ? `${greeting} • Oggi`
                        : selectedDateISO === tomorrowISO
                        ? 'Pianificazione • Domani'
                        : 'Vista Giornaliera'}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight capitalize">
                      {formatItalianDate(selectedDateISO)}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5 bg-white dark:bg-zinc-900 p-1 rounded-2xl border border-slate-200/80 dark:border-zinc-800 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setSelectedDateISO(addDaysToISO(selectedDateISO, -1))}
                      className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-400"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDateISO(todayISO)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                        selectedDateISO === todayISO
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-zinc-950'
                          : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      Oggi
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDateISO(tomorrowISO)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                        selectedDateISO === tomorrowISO
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-zinc-950'
                          : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      Domani
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDateISO(addDaysToISO(selectedDateISO, 1))}
                      className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-400"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Avanzamento */}
                <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-slate-200/80 dark:border-zinc-800 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-sm">
                      {completionStats.percent}%
                    </div>
                    <div>
                      <p className="text-sm font-semibold">
                        {completionStats.done} di {completionStats.total} impegni completati
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Avvia il timer su qualsiasi card per ricevere l&apos;avviso sonoro a fine blocco
                      </p>
                    </div>
                  </div>
                  <div className="hidden sm:block w-36 h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-300"
                      style={{ width: `${completionStats.percent}%` }}
                    />
                  </div>
                </div>

                {/* Filtro Rapido 7 Macro-Aree */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedDashboardCategory('tutte')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 border transition-colors ${
                      selectedDashboardCategory === 'tutte'
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-zinc-950 dark:border-white'
                        : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-800'
                    }`}
                  >
                    Tutti i 7 ambiti
                  </button>
                  {Object.values(CATEGORIES).map((cat) => {
                    const Icon = cat.icon;
                    const active = selectedDashboardCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedDashboardCategory(cat.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 border flex items-center gap-1.5 transition-colors ${
                          active
                            ? `${cat.badgeLight} ${cat.badgeDark} ring-1 ${cat.ring}`
                            : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-800'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {cat.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {/* Top 3 Priorità */}
                <section className="rounded-3xl bg-gradient-to-br from-amber-50/90 via-white to-orange-50/40 dark:from-zinc-900 dark:via-zinc-900 dark:to-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 p-4 sm:p-5">
                  <div className="flex items-center justify-between mb-3.5">
                    <div className="flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                      <h3 className="font-bold text-sm sm:text-base tracking-tight">
                        Top 3 Priorità Non Negoziabili
                      </h3>
                    </div>
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-100/80 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-full">
                      {top3Tasks.length}/3 fissate
                    </span>
                  </div>

                  {top3Tasks.length === 0 ? (
                    <div className="text-center py-6 px-4 rounded-2xl border border-dashed border-amber-300/70 dark:border-zinc-700">
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 mb-2.5">
                        Nessuna priorità fissata per questo giorno. Scegli massimo 3 cose chiave.
                      </p>
                      <button
                        type="button"
                        onClick={() => openCreateModal({ isTop3: true, priority: 'alta' })}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" /> Aggiungi Priorità Top
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5">
                      {top3Tasks.map((task) => renderTaskCard(task, false))}
                    </div>
                  )}
                </section>

                {/* Fasce Orarie */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {Object.values(SLOTS).map((slotInfo) => {
                    const slotTasks = regularTasksBySlot[slotInfo.id] || [];
                    return (
                      <section
                        key={slotInfo.id}
                        className="bg-white/60 dark:bg-zinc-900/40 rounded-3xl border border-slate-200/70 dark:border-zinc-800/70 p-4 flex flex-col"
                      >
                        <div className="flex items-center justify-between mb-3 px-1">
                          <div>
                            <h3 className="font-bold text-sm">{slotInfo.label}</h3>
                            <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                              {slotInfo.range}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openCreateModal({ slot: slotInfo.id })}
                            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="space-y-2.5 flex-1">
                          {slotTasks.length === 0 ? (
                            <div className="h-24 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800 flex items-center justify-center text-xs text-slate-400 dark:text-zinc-600">
                              Slot libero
                            </div>
                          ) : (
                            slotTasks.map((task) => renderTaskCard(task, true))
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: SETTIMANA */}
            {activeTab === 'settimana' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight">Panoramica Settimanale</h2>
                    <p className="text-sm text-slate-500 dark:text-zinc-400">
                      Sposta rapidamente gli impegni con -1g e +1g
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDateISO(addDaysToISO(selectedDateISO, -7))}
                      className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDateISO(todayISO)}
                      className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-semibold"
                    >
                      Questa settimana
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDateISO(addDaysToISO(selectedDateISO, 7))}
                      className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {weekDays.map((day) => {
                    const dayTasks = tasks.filter((t) => t.date === day.iso);
                    const isToday = day.iso === todayISO;
                    return (
                      <div
                        key={day.iso}
                        className={`rounded-3xl border p-4 flex flex-col justify-between ${
                          isToday
                            ? 'bg-white dark:bg-zinc-900 border-indigo-400/70 dark:border-indigo-500/50 ring-2 ring-indigo-500/10'
                            : 'bg-white/80 dark:bg-zinc-900/50 border-slate-200/80 dark:border-zinc-800'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-zinc-800">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDateISO(day.iso);
                                setActiveTab('oggi');
                              }}
                              className="flex items-center gap-2 text-left hover:opacity-80"
                            >
                              <span
                                className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold ${
                                  isToday
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300'
                                }`}
                              >
                                {day.dayNum}
                              </span>
                              <div>
                                <span className="font-bold text-sm capitalize block leading-none">
                                  {day.dayShort}
                                </span>
                                <span className="text-[11px] text-slate-400 capitalize">
                                  {day.monthShort}
                                </span>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => openCreateModal({ date: day.iso })}
                              className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="space-y-2">
                            {dayTasks.length === 0 ? (
                              <p className="text-xs text-slate-400 dark:text-zinc-600 py-4 text-center">
                                Nessun impegno
                              </p>
                            ) : (
                              dayTasks.map((t) => {
                                const cat = CATEGORIES[t.category] || CATEGORIES.lavoro;
                                return (
                                  <div
                                    key={t.id}
                                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200/60 dark:border-zinc-800/80 flex items-center justify-between gap-2"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => toggleTaskComplete(t)}
                                      className="flex items-center gap-2 min-w-0 flex-1 text-left"
                                    >
                                      <span className={`w-2 h-2 rounded-full shrink-0 ${cat.dot}`} />
                                      <span
                                        className={`text-xs font-medium truncate ${
                                          t.completed ? 'line-through text-slate-400' : ''
                                        }`}
                                      >
                                        {t.title}
                                      </span>
                                    </button>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => moveTaskDate(t, addDaysToISO(t.date, -1))}
                                        className="px-1.5 py-0.5 text-[10px] rounded bg-slate-200/70 dark:bg-zinc-800 hover:bg-slate-300"
                                      >
                                        -1g
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => moveTaskDate(t, addDaysToISO(t.date, 1))}
                                        className="px-1.5 py-0.5 text-[10px] rounded bg-slate-200/70 dark:bg-zinc-800 hover:bg-slate-300"
                                      >
                                        +1g
                                      </button>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: LE 7 MACRO-AREE */}
            {activeTab === 'aree' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight">Le 7 Macro-Aree</h2>
                    <p className="text-sm text-slate-500 dark:text-zinc-400">
                      Film, YouTube &amp; Twitch, Stand-up comedy, Disegno, Musica, Lavoro e Vita privata
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryFilter('tutte')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        selectedCategoryFilter === 'tutte'
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-zinc-950 dark:border-white'
                          : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-800'
                      }`}
                    >
                      Tutte
                    </button>
                    {Object.values(CATEGORIES).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategoryFilter(cat.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                          selectedCategoryFilter === cat.id
                            ? `${cat.badgeLight} ${cat.badgeDark}`
                            : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-800'
                        }`}
                      >
                        {cat.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-6">
                  {Object.values(CATEGORIES)
                    .filter((c) => selectedCategoryFilter === 'tutte' || c.id === selectedCategoryFilter)
                    .map((cat) => {
                      const CatIcon = cat.icon;
                      const areaTasks = tasks
                        .filter((t) => t.category === cat.id)
                        .sort((a, b) => {
                          if (a.completed !== b.completed) return a.completed ? 1 : -1;
                          return (a.date || '').localeCompare(b.date || '');
                        });

                      return (
                        <section
                          key={cat.id}
                          className="bg-white/70 dark:bg-zinc-900/40 rounded-3xl border border-slate-200/80 dark:border-zinc-800 p-4 sm:p-5"
                        >
                          <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`w-9 h-9 rounded-xl flex items-center justify-center border ${cat.badgeLight} ${cat.badgeDark}`}
                              >
                                <CatIcon className="w-4 h-4" />
                              </span>
                              <div>
                                <h3 className="font-bold text-base">{cat.label}</h3>
                                <span className="text-xs text-slate-400">
                                  {areaTasks.filter((t) => !t.completed).length} attività aperte
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => openCreateModal({ category: cat.id })}
                              className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5"
                            >
                              <Plus className="w-3.5 h-3.5" /> Aggiungi
                            </button>
                          </div>

                          {areaTasks.length === 0 ? (
                            <p className="text-xs text-slate-400 py-4 text-center">
                              Nessuna attività registrata in quest&apos;area.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {areaTasks.map((t) => (
                                <div key={t.id} className="space-y-1">
                                  <span className="text-[11px] font-medium text-slate-400 px-2 capitalize">
                                    {formatItalianDate(t.date)}
                                  </span>
                                  {renderTaskCard(t, true)}
                                </div>
                              ))}
                            </div>
                          )}
                        </section>
                      );
                    })}
                </div>
              </div>
            )}

            {/* TAB 4: NOTE, ROUTINE & IMPORTAZIONE PAGES */}
            {activeTab === 'note' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight">Note, Routine &amp; Apple Pages</h2>
                    <p className="text-sm text-slate-500 dark:text-zinc-400">
                      Scrivi le routine stand-up, importa file <code className="text-xs bg-slate-200/70 dark:bg-zinc-800 px-1.5 py-0.5 rounded">.pages</code> / <code className="text-xs bg-slate-200/70 dark:bg-zinc-800 px-1.5 py-0.5 rounded">.txt</code> / <code className="text-xs bg-slate-200/70 dark:bg-zinc-800 px-1.5 py-0.5 rounded">.md</code> e calcola i minuti di palco
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      {isImportingFile ? 'Importazione...' : 'Importa .pages / Note'}
                      <input
                        type="file"
                        multiple
                        accept=".pages,.txt,.md,.markdown,.rtf,text/plain,text/markdown"
                        onChange={handleFileImport}
                        className="hidden"
                      />
                    </label>

                    {notes.length > 0 && (
                      <button
                        type="button"
                        onClick={handleExportNotesBackup}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-zinc-800"
                      >
                        <Download className="w-3.5 h-3.5" /> Esporta
                      </button>
                    )}
                  </div>
                </div>

                {/* Editor Nuova Nota / Routine */}
                <form
                  onSubmit={handleAddNote}
                  className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/90 dark:border-zinc-800 p-4 shadow-xs space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-zinc-800">
                    <input
                      type="text"
                      value={quickNoteTitle}
                      onChange={(e) => setQuickNoteTitle(e.target.value)}
                      placeholder="Titolo routine o nota (es. Pezzo apertura serata / Scaletta corto)..."
                      className="flex-1 bg-transparent text-sm font-semibold focus:outline-none placeholder:text-slate-400 dark:placeholder:text-zinc-600"
                    />
                    <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-full self-start sm:self-auto">
                      {estimateStageMinutes(quickNoteText).words} parole • ~
                      {estimateStageMinutes(quickNoteText).minutes} min palco
                    </span>
                  </div>

                  <textarea
                    rows={4}
                    value={quickNoteText}
                    onChange={(e) => setQuickNoteText(e.target.value)}
                    placeholder="Scrivi qui il testo della routine stand-up, idee per un film, accordi o appunti..."
                    className="w-full bg-transparent text-sm sm:text-[15px] leading-relaxed resize-y focus:outline-none placeholder:text-slate-400 dark:placeholder:text-zinc-600"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-zinc-800">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {Object.values(CATEGORIES).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setQuickNoteCategory(cat.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                            quickNoteCategory === cat.id
                              ? `${cat.badgeLight} ${cat.badgeDark}`
                              : 'border-transparent text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {cat.shortLabel}
                        </button>
                      ))}
                    </div>

                    <button
                      type="submit"
                      disabled={!quickNoteText.trim() && !quickNoteTitle.trim()}
                      className="px-4 py-2 rounded-xl bg-slate-900 disabled:opacity-40 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-opacity"
                    >
                      <Plus className="w-3.5 h-3.5" /> Salva Nota / Routine
                    </button>
                  </div>
                </form>

                {/* Ricerca & Filtro Note */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={noteSearchQuery}
                      onChange={(e) => setNoteSearchQuery(e.target.value)}
                      placeholder="Cerca nelle routine e nelle note..."
                      className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs sm:text-sm focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setNoteCategoryFilter('tutte')}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border shrink-0 ${
                        noteCategoryFilter === 'tutte'
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-zinc-950 dark:border-white'
                          : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-800'
                      }`}
                    >
                      Tutte ({notes.length})
                    </button>
                    {Object.values(CATEGORIES).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setNoteCategoryFilter(cat.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold border shrink-0 ${
                          noteCategoryFilter === cat.id
                            ? `${cat.badgeLight} ${cat.badgeDark}`
                            : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-800'
                        }`}
                      >
                        {cat.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Lista Note Salvate */}
                {filteredNotes.length === 0 ? (
                  <div className="text-center py-12 bg-white/60 dark:bg-zinc-900/40 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800">
                    <FileText className="w-8 h-8 mx-auto text-slate-300 dark:text-zinc-600 mb-2" />
                    <p className="text-sm text-slate-500 dark:text-zinc-400">
                      Nessuna nota o routine trovata. Scrivi qui sopra oppure importa un file <strong>.pages</strong>.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredNotes.map((note) => {
                      const cat = CATEGORIES[note.category] || CATEGORIES.standup;
                      const stats = estimateStageMinutes(note.content);
                      return (
                        <div
                          key={note.id}
                          className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-4 flex flex-col justify-between gap-4 shadow-xs"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${cat.badgeLight} ${cat.badgeDark}`}
                                >
                                  {cat.shortLabel}
                                </span>
                                {note.sourceType && note.sourceType !== 'manuale' && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/50">
                                    {note.sourceType}
                                  </span>
                                )}
                                <span className="text-[11px] text-slate-400">
                                  {stats.words} parole (~{stats.minutes}m)
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setEditingNote(note)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteNote(note.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {note.title && (
                              <h4 className="font-bold text-sm mb-1.5 text-slate-900 dark:text-zinc-100">
                                {note.title}
                              </h4>
                            )}

                            <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed line-clamp-6">
                              {note.content}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingNote(note)}
                              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                            >
                              Apri testo completo
                            </button>

                            <button
                              type="button"
                              onClick={() => convertNoteToTask(note)}
                              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                            >
                              Pianifica prova/lavoro <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* --- NAVIGAZIONE INFERIORE IPHONE --- */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-slate-200/80 dark:border-zinc-800/80 px-2 py-1.5 flex items-center justify-around">
          {[
            { id: 'oggi', label: 'Oggi', icon: LayoutDashboard },
            { id: 'settimana', label: 'Settimana', icon: CalendarIcon },
            { id: 'aree', label: '7 Aree', icon: FolderKanban },
            { id: 'note', label: 'Note & Pages', icon: StickyNote }
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-slate-950 dark:text-white font-bold'
                    : 'text-slate-400 dark:text-zinc-500'
                }`}
              >
                <Icon className={`w-5 h-5 mb-0.5 ${active ? 'stroke-[2.4]' : ''}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* --- MODALE CREA / MODIFICA IMPEGNO --- */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
            <div className="w-full sm:max-w-lg bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-zinc-800 p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold">
                  {editingTask ? 'Modifica Impegno' : 'Nuovo Impegno'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveTask} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                    Cosa devi fare?
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Es. Montaggio video-critica / Prove stand-up..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1.5">
                    Ambito / Macro-Area
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {Object.values(CATEGORIES).map((cat) => {
                      const Icon = cat.icon;
                      const selected = formCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setFormCategory(cat.id)}
                          className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                            selected
                              ? `${cat.badgeLight} ${cat.badgeDark} ring-2 ${cat.ring}`
                              : 'bg-slate-50 dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{cat.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-600 dark:text-zinc-400">
                      Durata Timer (minuti)
                    </label>
                    <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                      Suona avviso al termine
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {DURATION_PRESETS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setFormDurationMinutes(mins)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                          Number(formDurationMinutes) === mins
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                    <input
                      type="number"
                      min="1"
                      max="480"
                      value={formDurationMinutes}
                      onChange={(e) => setFormDurationMinutes(e.target.value)}
                      className="w-20 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-center"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                      Data
                    </label>
                    <input
                      type="date"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                      Orario (opzionale)
                    </label>
                    <input
                      type="time"
                      value={formTime}
                      onChange={(e) => setFormTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                      Fascia Giornaliera
                    </label>
                    <select
                      value={formSlot}
                      onChange={(e) => setFormSlot(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm"
                    >
                      <option value="mattina">Mattina</option>
                      <option value="pomeriggio">Pomeriggio</option>
                      <option value="sera">Sera &amp; Offline</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                      Urgenza
                    </label>
                    <select
                      value={formPriority}
                      onChange={(e) => setFormPriority(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm"
                    >
                      <option value="alta">Alta</option>
                      <option value="media">Media</option>
                      <option value="bassa">Bassa</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center justify-between p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/40 cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                    <div>
                      <span className="text-xs font-bold block">Fissa tra le Top 3 del giorno</span>
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Massimo 3 priorità chiave per mantenere il focus
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={formIsTop3}
                    onChange={(e) => setFormIsTop3(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 rounded"
                  />
                </label>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                    Note operative
                  </label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Dettagli, link o scaletta veloce..."
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
                  >
                    Annulla
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 shadow-xs"
                  >
                    <Check className="w-4 h-4" />
                    {editingTask ? 'Salva modifiche' : 'Crea impegno'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* --- MODALE MODIFICA NOTA / ROUTINE --- */}
        {editingNote && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
            <div className="w-full sm:max-w-2xl bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-zinc-800 p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold">Modifica Nota / Routine</h3>
                <button
                  type="button"
                  onClick={() => setEditingNote(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateNote} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">
                    Titolo
                  </label>
                  <input
                    type="text"
                    value={editingNote.title || ''}
                    onChange={(e) => setEditingNote({ ...editingNote, title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1.5">
                    Ambito
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.values(CATEGORIES).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setEditingNote({ ...editingNote, category: cat.id })}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border ${
                          editingNote.category === cat.id
                            ? `${cat.badgeLight} ${cat.badgeDark}`
                            : 'bg-slate-50 dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 text-slate-500'
                        }`}
                      >
                        {cat.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-600 dark:text-zinc-400">
                      Testo Routine / Appunti
                    </label>
                    <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                      {estimateStageMinutes(editingNote.content).words} parole • ~
                      {estimateStageMinutes(editingNote.content).minutes} min palco
                    </span>
                  </div>
                  <textarea
                    rows={10}
                    value={editingNote.content || ''}
                    onChange={(e) => setEditingNote({ ...editingNote, content: e.target.value })}
                    className="w-full px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingNote(null)}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-400"
                  >
                    Annulla
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" /> Salva Routine
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* --- MODALE AVVISO SONORO FINE TIMER --- */}
        {timerAlarmModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
            <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl border border-indigo-400/50 p-6 shadow-2xl text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
                <Bell className="w-7 h-7 animate-bounce" />
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {timerAlarmModal.isBreak ? 'Pausa Terminata' : 'Blocco Tempo Scaduto'}
                </span>
                <h3 className="text-xl font-bold mt-1">{timerAlarmModal.title}</h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
                  {timerAlarmModal.isBreak
                    ? 'La pausa è finita. Vuoi avviare il prossimo impegno in agenda?'
                    : 'Hai raggiunto il tempo previsto: passa alla prossima attività o fai una pausa.'}
                </p>
              </div>

              <div className="space-y-2 pt-2">
                {!timerAlarmModal.isBreak && (
                  <button
                    type="button"
                    onClick={() => handleCompleteAndNextTask(timerAlarmModal.taskId)}
                    className="w-full py-3 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-sm"
                  >
                    <SkipForward className="w-4 h-4" /> Completa e passa al prossimo impegno
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleStartBreakTimer(5)}
                    className="py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 border border-emerald-200/70 dark:border-emerald-800/50"
                  >
                    <Coffee className="w-3.5 h-3.5" /> Pausa 5 min
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStartBreakTimer(10)}
                    className="py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 border border-emerald-200/70 dark:border-emerald-800/50"
                  >
                    <Coffee className="w-3.5 h-3.5" /> Pausa 10 min
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setTimerAlarmModal(null)}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
                >
                  Chiudi avviso
                </button>
              </div>
            </div>
          </div>
        )}

        {/* --- TOAST NOTIFICA --- */}
        {toastMessage && (
          <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-slate-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold px-4 py-3 rounded-2xl shadow-lg flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
}