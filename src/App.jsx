import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  BookOpenText,
  Bot,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  Download,
  FileCheck2,
  FileText,
  Gavel,
  Languages,
  Library,
  Mic,
  Pause,
  Play,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { constitutionArticles, knowledgeMeta } from './data/legalKnowledge.js';
import {
  analyzeDocument,
  buildDocument,
  buildLegalAnswer,
  buildLegalAnswerFallback,
  findRelevantArticles,
} from './lib/ragEngine.js';

const copy = {
  ru: {
    brand: 'ZAN AI',
    mode: 'Информационный сервис по праву РК',
    heroTitle: 'Юридический помощник по праву РК',
    heroLead:
      'Задайте вопрос обычным языком. Ответ строится только из подключенного корпуса права Казахстана, со ссылками на нормы. Это информационно-справочный сервис, не юридическая консультация.',
    ask: 'Спросить',
    chat: 'Чат',
    situation: 'Анализ',
    constitution: 'Статьи',
    documents: 'Документы',
    review: 'Проверка',
    about: 'О сервисе',
    source: 'Источник',
    disclaimer: knowledgeMeta.disclaimerRu,
    inputLabel: 'Опишите ситуацию или задайте вопрос',
    inputPlaceholder: 'Например: работодатель удерживает зарплату и не дает письменный ответ',
    quickPrompts: [
      'Меня задержала полиция, что проверить?',
      'Госорган не отвечает на обращение',
      'Работодатель угрожает увольнением',
      'Можно ли отказать из-за языка заявления?',
    ],
    answer: 'Ответ',
    shortAnswer: 'Краткий вывод',
    explanation: 'Объяснение простым языком',
    citations: 'Нормы закона',
    steps: 'Что делать дальше',
    related: 'Найденные статьи',
    readAloud: 'Озвучить',
    voice: 'Голос',
    stop: 'Стоп',
    searchLabel: 'Поиск по статьям',
    searchPlaceholder: 'право на труд, дискриминация, частная жизнь...',
    situationLabel: 'Опишите проблему',
    analyze: 'Разобрать ситуацию',
    docTemplate: 'Шаблон',
    docTarget: 'Адресат',
    docName: 'Ваше имя',
    docFacts: 'Факты',
    docDemand: 'Требование',
    generate: 'Сформировать',
    download: 'Скачать TXT',
    reviewLabel: 'Вставьте текст жалобы или обращения',
    reviewAction: 'Проверить риски',
    noRisks: 'Критичных структурных рисков не найдено.',
    demoNotice:
      'Демо-корпус: ключевые статьи Конституции РК. Production-корпус: полный официальный текст законодательства РК через RAG.',
    article: 'Статья',
    example: 'Пример',
    plain: 'Просто',
    history: 'История сессии',
    emptyHistory: 'Пока нет сохраненных ответов.',
    aboutTitle: 'Что такое ZAN AI',
    aboutLead:
      'ZAN AI — информационно-справочный сервис по законодательству Республики Казахстан. Не юридическая консультация, не замена адвоката.',
    aboutStatus: 'Статус сервиса',
    aboutStatusItems: [
      'Не юридическая консультация.',
      'Информационно-справочная система по законодательству РК.',
      'Каждый ответ содержит ссылки на нормы закона.',
      'Для сложных случаев рекомендуется обращаться к адвокату.',
    ],
    aboutDoesTitle: 'Что сервис делает',
    aboutDoes: [
      'Трудовые вопросы',
      'Семейное право',
      'Госуслуги',
      'Обращения в госорганы',
      'Штрафы',
      'Права потребителей',
      'ЖКХ',
      'Социальные выплаты',
      'Земельные вопросы базового уровня',
      'ИП и малый бизнес',
    ],
    aboutDoesNotTitle: 'Чего сервис не делает',
    aboutDoesNot:
      'По этим темам сервис не предоставляет информацию. Обратитесь к профильному специалисту.',
    aboutDoesNotItems: [
      'Уголовная защита',
      'Сложные налоговые споры',
      'Международное право',
      'Банкротство',
      'Судебное представительство',
      'Подготовка незаконных схем',
    ],
    aboutAudienceTitle: 'Для кого',
    aboutAudience: [
      'Граждане Казахстана',
      'Малый бизнес',
      'Самозанятые',
      'Индивидуальные предприниматели',
    ],
    aboutFormatTitle: 'Формат ответа',
    aboutFormat: [
      'Краткий вывод',
      'Объяснение простым языком',
      'Нормы закона',
      'Что делать дальше',
      'Дисклеймер',
    ],
    notCoveredTitle: 'Сервис не покрывает эту тему',
    notCoveredAnswer:
      'ZAN AI не предоставляет информацию по этой теме. Сервис работает с трудовыми, семейными, потребительскими, жилищными, административными вопросами и обращениями в госорганы. По вашему вопросу рекомендуется обратиться к профильному специалисту.',
    thinking: 'Готовлю ответ по подключенному корпусу...',
    answerError: 'Не удалось получить ответ. Проверьте backend и попробуйте еще раз.',
  },
  kk: {
    brand: 'ZAN AI',
    mode: 'ҚР құқығы бойынша ақпараттық сервис',
    heroTitle: 'ҚР құқығы бойынша заң көмекшісі',
    heroLead:
      'Сұрағыңызды қарапайым тілмен жазыңыз. Жауап тек қосылған Қазақстан құқығы корпусынан, нормаларға сілтемелермен беріледі. Бұл ақпараттық-анықтамалық сервис, заңи кеңес емес.',
    ask: 'Сұрау',
    chat: 'Чат',
    situation: 'Талдау',
    constitution: 'Баптар',
    documents: 'Құжаттар',
    review: 'Тексеру',
    about: 'Сервис туралы',
    source: 'Дереккөз',
    disclaimer: knowledgeMeta.disclaimerKk,
    inputLabel: 'Жағдайды сипаттаңыз немесе сұрақ қойыңыз',
    inputPlaceholder: 'Мысалы: жұмыс беруші жалақыны ұстап отыр және жазбаша жауап бермейді',
    quickPrompts: [
      'Полиция ұстаса, нені тексеру керек?',
      'Меморган өтінішке жауап бермейді',
      'Жұмыс беруші жұмыстан шығарумен қорқытады',
      'Өтініш тіліне байланысты бас тарта ала ма?',
    ],
    answer: 'Жауап',
    shortAnswer: 'Қысқа қорытынды',
    explanation: 'Қарапайым тілмен түсіндіру',
    citations: 'Заң нормалары',
    steps: 'Не істеу керек',
    related: 'Табылған баптар',
    readAloud: 'Дыбыстау',
    voice: 'Дауыс',
    stop: 'Тоқтату',
    searchLabel: 'Баптар бойынша іздеу',
    searchPlaceholder: 'еңбек құқығы, кемсіту, жеке өмір...',
    situationLabel: 'Мәселені сипаттаңыз',
    analyze: 'Жағдайды талдау',
    docTemplate: 'Үлгі',
    docTarget: 'Адресат',
    docName: 'Атыңыз',
    docFacts: 'Фактілер',
    docDemand: 'Талап',
    generate: 'Қалыптастыру',
    download: 'TXT жүктеу',
    reviewLabel: 'Шағым немесе өтініш мәтінін қойыңыз',
    reviewAction: 'Тәуекелдерді тексеру',
    noRisks: 'Маңызды құрылымдық тәуекелдер табылмады.',
    demoNotice:
      'Демо-корпус: ҚР Конституциясының негізгі баптары. Өндірістік корпус: ҚР заңнамасының толық ресми мәтіні RAG арқылы.',
    article: 'Бап',
    example: 'Мысал',
    plain: 'Қарапайым',
    history: 'Сессия тарихы',
    emptyHistory: 'Әзірге сақталған жауап жоқ.',
    aboutTitle: 'ZAN AI дегеніміз не',
    aboutLead:
      'ZAN AI — Қазақстан Республикасының заңнамасы бойынша ақпараттық-анықтамалық сервис. Заңи кеңес емес, адвокатты алмастырмайды.',
    aboutStatus: 'Сервис мәртебесі',
    aboutStatusItems: [
      'Заңи кеңес бермейді.',
      'ҚР заңнамасы бойынша ақпараттық-анықтамалық жүйе.',
      'Әрбір жауапта заң нормаларына сілтемелер болады.',
      'Күрделі жағдайларда адвокатқа жүгіну ұсынылады.',
    ],
    aboutDoesTitle: 'Сервис нені істейді',
    aboutDoes: [
      'Еңбек құқығы',
      'Отбасы құқығы',
      'Мемлекеттік қызметтер',
      'Меморгандарға өтініштер',
      'Айыппұлдар',
      'Тұтынушы құқықтары',
      'ТКШ',
      'Әлеуметтік төлемдер',
      'Жер сұрақтарының негізгі деңгейі',
      'ЖК және шағын бизнес',
    ],
    aboutDoesNotTitle: 'Сервис нені істемейді',
    aboutDoesNot:
      'Бұл тақырыптар бойынша сервис ақпарат бермейді. Бейінді маманға жүгініңіз.',
    aboutDoesNotItems: [
      'Қылмыстық қорғау',
      'Күрделі салық даулары',
      'Халықаралық құқық',
      'Банкроттық',
      'Сотта өкілдік',
      'Заңсыз схемаларды дайындау',
    ],
    aboutAudienceTitle: 'Кім үшін',
    aboutAudience: [
      'Қазақстан азаматтары',
      'Шағын бизнес',
      'Өзін-өзі жұмыспен қамтығандар',
      'Жеке кәсіпкерлер',
    ],
    aboutFormatTitle: 'Жауап пішімі',
    aboutFormat: [
      'Қысқа қорытынды',
      'Қарапайым тілмен түсіндіру',
      'Заң нормалары',
      'Не істеу керек',
      'Дисклеймер',
    ],
    notCoveredTitle: 'Сервис бұл тақырыпты қамтымайды',
    notCoveredAnswer:
      'ZAN AI бұл тақырып бойынша ақпарат бермейді. Сервис еңбек, отбасы, тұтынушы, тұрғын үй, әкімшілік мәселелері және меморгандарға өтініштер бойынша жұмыс істейді. Сіздің сұрағыңыз бойынша бейінді маманға жүгіну ұсынылады.',
    thinking: 'Қосылған корпус бойынша жауап дайындалып жатыр...',
    answerError: 'Жауап алу мүмкін болмады. Backend жұмысын тексеріп, қайталап көріңіз.',
  },
};

const navItems = [
  { key: 'chat', icon: Bot },
  { key: 'situation', icon: ClipboardCheck },
  { key: 'constitution', icon: Library },
  { key: 'documents', icon: FileText },
  { key: 'review', icon: FileCheck2 },
  { key: 'about', icon: ShieldCheck },
];

const templates = {
  ru: ['Жалоба в государственный орган', 'Заявление в полицию', 'Обращение в акимат', 'Запрос на доступ к информации'],
  kk: ['Мемлекеттік органға шағым', 'Полицияға арыз', 'Әкімдікке өтініш', 'Ақпаратқа қол жеткізу сұрауы'],
};

function ArticleReference({ article, language }) {
  const t = copy[language];
  return (
    <article className="article-card">
      <div className="article-number">
        <span>{t.article}</span>
        <strong>{article.article}</strong>
      </div>
      <div>
        <h3>{language === 'kk' ? article.titleKk : article.titleRu}</h3>
        <p>{language === 'kk' ? article.textKk : article.textRu}</p>
        <div className="article-meta">
          <span>
            <BookOpenText size={16} aria-hidden="true" />
            {t.plain}: {language === 'kk' ? article.plainKk : article.plainRu}
          </span>
          <span>
            <CircleHelp size={16} aria-hidden="true" />
            {t.example}: {language === 'kk' ? article.exampleKk : article.exampleRu}
          </span>
        </div>
      </div>
    </article>
  );
}

function AnswerPanel({ result, language, onSpeak }) {
  const t = copy[language];

  return (
    <section className="answer-panel" aria-live="polite">
      <div className="panel-heading">
        <div>
          <span className={`status-pill ${result.type}`}>
            {result.type === 'out-of-scope' ||
            result.type === 'no-source' ||
            result.type === 'not-covered' ? (
              <AlertTriangle size={16} aria-hidden="true" />
            ) : (
              <ShieldCheck size={16} aria-hidden="true" />
            )}
            {result.title}
          </span>
          <h2>{t.answer}</h2>
        </div>
        <button className="icon-button" type="button" onClick={() => onSpeak(result.answer)} aria-label={t.readAloud}>
          <Volume2 size={18} aria-hidden="true" />
        </button>
      </div>

      {result.shortAnswer && (
        <div className="answer-block">
          <h3>{t.shortAnswer}</h3>
          <p className="answer-text">{result.shortAnswer}</p>
        </div>
      )}

      {result.explanation && (
        <div className="answer-block">
          <h3>{t.explanation}</h3>
          <p className="answer-text">{result.explanation}</p>
        </div>
      )}

      {result.citations.length > 0 && (
        <div className="answer-block">
          <h3>{t.citations}</h3>
          <div className="citation-row" aria-label={t.citations}>
            {result.citations.map((citation) => (
              <span className="citation" key={citation}>
                {citation}
              </span>
            ))}
          </div>
        </div>
      )}

      {result.steps.length > 0 && (
        <div className="answer-block">
          <h3>{t.steps}</h3>
          <div className="step-list">
            {result.steps.map((step, index) => (
              <div className="step" key={step}>
                <span>{index + 1}</span>
                <p>{step}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {result.articles.length > 0 && (
        <div className="compact-grid">
          {result.articles.slice(0, 3).map((article) => (
            <ArticleReference article={article} language={language} key={article.key || article.article} />
          ))}
        </div>
      )}

      <p className="answer-disclaimer">{t.disclaimer}</p>
    </section>
  );
}

function downloadText(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function App() {
  const [language, setLanguage] = useState('ru');
  const [active, setActive] = useState('chat');
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState(() => [
    {
      role: 'assistant',
      text:
        language === 'kk'
          ? 'Сәлеметсіз бе. Мен Қазақстан Республикасы заңнамасы бойынша ақпараттық-анықтамалық сервиспін. Әрбір жауапта нормаларға сілтемелер болады.'
          : 'Здравствуйте. Я информационно-справочный сервис по законодательству Республики Казахстан. Каждый ответ содержит ссылки на нормы закона.',
    },
  ]);
  const [lastResult, setLastResult] = useState(() => buildLegalAnswerFallback('право на юридическую помощь', 'ru'));
  const [isAnswerLoading, setIsAnswerLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [situation, setSituation] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [reviewResult, setReviewResult] = useState(null);
  const [docValues, setDocValues] = useState({
    template: templates.ru[0],
    target: 'В компетентный государственный орган',
    name: '',
    facts: '',
    demand: 'Прошу провести проверку и предоставить письменный ответ.',
  });
  const [documentText, setDocumentText] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const inputRef = useRef(null);
  const t = copy[language];

  const filteredArticles = useMemo(() => {
    if (!search.trim()) return constitutionArticles;
    const direct = findRelevantArticles(search, language, constitutionArticles.length);
    return direct.length ? direct : constitutionArticles.filter((article) => `${article.article}`.includes(search.trim()));
  }, [language, search]);

  const submitQuery = async (value = query) => {
    const clean = value.trim();
    if (!clean) return;
    const pendingId = `pending-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setQuery('');
    setActive('chat');
    setMessages((items) => [
      ...items,
      { role: 'user', text: clean },
      { role: 'assistant', text: t.thinking, citations: [], pendingId },
    ]);
    setIsAnswerLoading(true);
    try {
      const result = await buildLegalAnswer(clean, language);
      setMessages((items) =>
        items.map((message) =>
          message.pendingId === pendingId
            ? { role: 'assistant', text: result.answer, citations: result.citations }
            : message,
        ),
      );
      setLastResult(result);
    } catch (error) {
      console.warn('[ZAN AI] answer failed:', error);
      setMessages((items) =>
        items.map((message) =>
          message.pendingId === pendingId
            ? { role: 'assistant', text: t.answerError, citations: [] }
            : message,
        ),
      );
    } finally {
      setIsAnswerLoading(false);
    }
  };

  const analyzeCurrentSituation = async () => {
    const clean = situation.trim();
    if (!clean) return;
    const pendingId = `pending-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setMessages((items) => [
      ...items,
      { role: 'user', text: clean },
      { role: 'assistant', text: t.thinking, citations: [], pendingId },
    ]);
    setActive('chat');
    setIsAnswerLoading(true);
    try {
      const result = await buildLegalAnswer(clean, language);
      setLastResult(result);
      setMessages((items) =>
        items.map((message) =>
          message.pendingId === pendingId
            ? { role: 'assistant', text: result.answer, citations: result.citations }
            : message,
        ),
      );
    } catch (error) {
      console.warn('[ZAN AI] situation analysis failed:', error);
      setMessages((items) =>
        items.map((message) =>
          message.pendingId === pendingId
            ? { role: 'assistant', text: t.answerError, citations: [] }
            : message,
        ),
      );
    } finally {
      setIsAnswerLoading(false);
    }
  };

  const speak = (text) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'kk' ? 'kk-KZ' : 'ru-RU';
    utterance.rate = 0.95;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  const startVoice = () => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setQuery(
        language === 'kk'
          ? 'Браузер дауыс енгізуді қолдамайды. Сұрақты мәтінмен жазыңыз.'
          : 'Браузер не поддерживает голосовой ввод. Напишите вопрос текстом.',
      );
      inputRef.current?.focus();
      return;
    }
    const recognition = new Recognition();
    recognition.lang = language === 'kk' ? 'kk-KZ' : 'ru-RU';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setQuery(transcript);
      inputRef.current?.focus();
    };
    recognition.start();
  };

  const switchLanguage = () => {
    const next = language === 'ru' ? 'kk' : 'ru';
    setLanguage(next);
    setDocValues((values) => ({
      ...values,
      template: templates[next][0],
      target: next === 'kk' ? 'Құзырлы органға' : 'В компетентный государственный орган',
      demand: next === 'kk' ? 'Тексеру жүргізіп, жазбаша жауап беруді сұраймын.' : 'Прошу провести проверку и предоставить письменный ответ.',
    }));
    setLastResult(buildLegalAnswerFallback(next === 'kk' ? 'заң көмегі' : 'юридическая помощь', next));
  };

  const generateDocument = () => {
    const text = buildDocument(docValues.template, docValues, language);
    setDocumentText(text);
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <Scale size={24} />
          </div>
          <div>
            <strong>{t.brand}</strong>
            <span>{t.mode}</span>
          </div>
        </div>

        <nav className="main-nav" aria-label="Primary">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                className={active === item.key ? 'active' : ''}
                type="button"
                key={item.key}
                onClick={() => setActive(item.key)}
              >
                <Icon size={19} aria-hidden="true" />
                <span>{t[item.key]}</span>
              </button>
            );
          })}
        </nav>

        <div className="source-panel">
          <span>
            <BadgeCheck size={16} aria-hidden="true" />
            {t.source}
          </span>
          <a href={language === 'kk' ? knowledgeMeta.constitutionKk : knowledgeMeta.constitutionRu} target="_blank" rel="noreferrer">
            adilet.zan.kz
          </a>
        </div>
      </aside>

      <main id="main" className="main-content">
        <section className="hero-stage">
          <div className="hero-scrim" />
          <div className="topbar">
            <div className="jurisdiction-badge">
              <ShieldCheck size={17} aria-hidden="true" />
              <span>{t.mode}</span>
            </div>
            <button className="language-toggle" type="button" onClick={switchLanguage}>
              <Languages size={18} aria-hidden="true" />
              <span>{language === 'ru' ? 'RU' : 'KK'}</span>
            </button>
          </div>

          <div className="hero-content">
            <div className="hero-copy">
              <span className="eyebrow">
                <Gavel size={17} aria-hidden="true" />
                {t.brand}
              </span>
              <h1>{t.heroTitle}</h1>
              <p>{t.heroLead}</p>
              <div className="hero-actions">
                <button className="primary-action" type="button" onClick={() => inputRef.current?.focus()}>
                  <Send size={19} aria-hidden="true" />
                  {t.ask}
                </button>
                <button className="secondary-action" type="button" onClick={() => setActive('constitution')}>
                  <Library size={19} aria-hidden="true" />
                  {t.constitution}
                </button>
              </div>
            </div>

            <form
              className="hero-composer"
              onSubmit={(event) => {
                event.preventDefault();
                void submitQuery();
              }}
            >
              <label htmlFor="legal-query">{t.inputLabel}</label>
              <textarea
                id="legal-query"
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.inputPlaceholder}
                rows={4}
              />
              <div className="composer-actions">
                <button className="icon-button" type="button" onClick={startVoice} aria-label={t.voice}>
                  <Mic size={18} aria-hidden="true" />
                </button>
                <button className="icon-button" type="button" onClick={isSpeaking ? stopSpeaking : () => speak(lastResult.answer)} aria-label={isSpeaking ? t.stop : t.readAloud}>
                  {isSpeaking ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
                </button>
                <button className="send-button" type="submit" disabled={isAnswerLoading}>
                  <Send size={18} aria-hidden="true" />
                  {t.ask}
                </button>
              </div>
            </form>
          </div>
        </section>

        <section className="workspace">
          <div className="notice">
            <AlertTriangle size={18} aria-hidden="true" />
            <p>{t.demoNotice}</p>
          </div>

          {active === 'chat' && (
            <div className="two-column">
              <section className="chat-panel">
                <div className="panel-heading">
                  <div>
                    <span className="status-pill constitution">
                      <Bot size={16} aria-hidden="true" />
                      {t.chat}
                    </span>
                    <h2>{t.history}</h2>
                  </div>
                </div>
                <div className="message-list">
                  {messages.length === 0 && <p className="muted-text">{t.emptyHistory}</p>}
                  {messages.map((message, index) => (
                    <div className={`message ${message.role}`} key={`${message.role}-${index}`}>
                      <span>{message.role === 'assistant' ? t.brand : language === 'kk' ? 'Сіз' : 'Вы'}</span>
                      <p>{message.text}</p>
                      {message.citations?.length > 0 && (
                        <div className="citation-row">
                          {message.citations.map((citation) => (
                            <span className="citation" key={citation}>
                              {citation}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="prompt-grid">
                  {t.quickPrompts.map((prompt) => (
                    <button type="button" key={prompt} onClick={() => void submitQuery(prompt)} disabled={isAnswerLoading}>
                      <ChevronRight size={16} aria-hidden="true" />
                      {prompt}
                    </button>
                  ))}
                </div>
              </section>
              <AnswerPanel result={lastResult} language={language} onSpeak={speak} />
            </div>
          )}

          {active === 'situation' && (
            <div className="two-column">
              <section className="tool-panel">
                <div className="panel-heading">
                  <div>
                    <span className="status-pill law-topic">
                      <ClipboardCheck size={16} aria-hidden="true" />
                      {t.situation}
                    </span>
                    <h2>{t.situationLabel}</h2>
                  </div>
                </div>
                <label htmlFor="situation-text">{t.situationLabel}</label>
                <textarea
                  id="situation-text"
                  value={situation}
                  onChange={(event) => setSituation(event.target.value)}
                  rows={9}
                  placeholder={t.inputPlaceholder}
                />
                <button className="primary-action full" type="button" onClick={() => void analyzeCurrentSituation()} disabled={isAnswerLoading}>
                  <ClipboardCheck size={18} aria-hidden="true" />
                  {t.analyze}
                </button>
              </section>
              <AnswerPanel result={lastResult} language={language} onSpeak={speak} />
            </div>
          )}

          {active === 'constitution' && (
            <section className="wide-panel">
              <div className="panel-heading">
                <div>
                  <span className="status-pill constitution">
                    <Library size={16} aria-hidden="true" />
                    {t.constitution}
                  </span>
                  <h2>{t.searchLabel}</h2>
                </div>
              </div>
              <div className="searchbar">
                <Search size={19} aria-hidden="true" />
                <label className="sr-only" htmlFor="article-search">
                  {t.searchLabel}
                </label>
                <input
                  id="article-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t.searchPlaceholder}
                />
              </div>
              <div className="article-grid">
                {filteredArticles.map((article) => (
                  <ArticleReference article={article} language={language} key={article.key || article.article} />
                ))}
              </div>
            </section>
          )}

          {active === 'documents' && (
            <div className="two-column">
              <section className="tool-panel">
                <div className="panel-heading">
                  <div>
                    <span className="status-pill constitution">
                      <FileText size={16} aria-hidden="true" />
                      {t.documents}
                    </span>
                    <h2>{t.generate}</h2>
                  </div>
                </div>
                <div className="form-grid">
                  <label>
                    {t.docTemplate}
                    <select
                      value={docValues.template}
                      onChange={(event) => setDocValues((values) => ({ ...values, template: event.target.value }))}
                    >
                      {templates[language].map((template) => (
                        <option value={template} key={template}>
                          {template}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t.docTarget}
                    <input
                      value={docValues.target}
                      onChange={(event) => setDocValues((values) => ({ ...values, target: event.target.value }))}
                    />
                  </label>
                  <label>
                    {t.docName}
                    <input
                      value={docValues.name}
                      onChange={(event) => setDocValues((values) => ({ ...values, name: event.target.value }))}
                    />
                  </label>
                  <label>
                    {t.docFacts}
                    <textarea
                      rows={5}
                      value={docValues.facts}
                      onChange={(event) => setDocValues((values) => ({ ...values, facts: event.target.value }))}
                    />
                  </label>
                  <label>
                    {t.docDemand}
                    <textarea
                      rows={3}
                      value={docValues.demand}
                      onChange={(event) => setDocValues((values) => ({ ...values, demand: event.target.value }))}
                    />
                  </label>
                </div>
                <button className="primary-action full" type="button" onClick={generateDocument}>
                  <FileText size={18} aria-hidden="true" />
                  {t.generate}
                </button>
              </section>
              <section className="output-panel">
                <div className="panel-heading">
                  <div>
                    <span className="status-pill constitution">
                      <CheckCircle2 size={16} aria-hidden="true" />
                      {language === 'kk' ? 'Нәтиже' : 'Результат'}
                    </span>
                    <h2>{t.documents}</h2>
                  </div>
                  {documentText && (
                    <button className="icon-button" type="button" onClick={() => downloadText('ai-advocate-rk-document.txt', documentText)} aria-label={t.download}>
                      <Download size={18} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <pre>{documentText || (language === 'kk' ? 'Құжат осында пайда болады.' : 'Документ появится здесь.')}</pre>
              </section>
            </div>
          )}

          {active === 'review' && (
            <div className="two-column">
              <section className="tool-panel">
                <div className="panel-heading">
                  <div>
                    <span className="status-pill law-topic">
                      <FileCheck2 size={16} aria-hidden="true" />
                      {t.review}
                    </span>
                    <h2>{t.reviewLabel}</h2>
                  </div>
                </div>
                <label htmlFor="review-text">{t.reviewLabel}</label>
                <textarea
                  id="review-text"
                  value={reviewText}
                  onChange={(event) => setReviewText(event.target.value)}
                  rows={12}
                />
                <button
                  className="primary-action full"
                  type="button"
                  onClick={() => setReviewResult(analyzeDocument(reviewText, language))}
                >
                  <FileCheck2 size={18} aria-hidden="true" />
                  {t.reviewAction}
                </button>
              </section>
              <section className="answer-panel">
                <div className="panel-heading">
                  <div>
                    <span className="status-pill constitution">
                      <BriefcaseBusiness size={16} aria-hidden="true" />
                      {language === 'kk' ? 'Есеп' : 'Отчет'}
                    </span>
                    <h2>{t.review}</h2>
                  </div>
                </div>
                {!reviewResult ? (
                  <p className="answer-text">{language === 'kk' ? 'Тексеру нәтижесі осында көрінеді.' : 'Результат проверки появится здесь.'}</p>
                ) : (
                  <>
                    <p className="answer-text">{reviewResult.status}</p>
                    <div className="step-list">
                      {(reviewResult.risks.length ? reviewResult.risks : [t.noRisks]).map((risk, index) => (
                        <div className="step" key={risk}>
                          <span>{index + 1}</span>
                          <p>{risk}</p>
                        </div>
                      ))}
                    </div>
                    <div className="compact-grid">
                      {reviewResult.articles.map((article) => (
                        <ArticleReference article={article} language={language} key={article.key || article.article} />
                      ))}
                    </div>
                  </>
                )}
              </section>
            </div>
          )}

          {active === 'about' && (
            <section className="wide-panel">
              <div className="panel-heading">
                <div>
                  <span className="status-pill constitution">
                    <ShieldCheck size={16} aria-hidden="true" />
                    {t.about}
                  </span>
                  <h2>{t.aboutTitle}</h2>
                </div>
              </div>
              <p className="answer-text">{t.aboutLead}</p>

              <div className="about-section">
                <h3>{t.aboutStatus}</h3>
                <ul className="about-list">
                  {t.aboutStatusItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="about-section">
                <h3>{t.aboutDoesTitle}</h3>
                <ul className="about-list does">
                  {t.aboutDoes.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="about-section">
                <h3>{t.aboutDoesNotTitle}</h3>
                <p className="answer-text">{t.aboutDoesNot}</p>
                <ul className="about-list does-not">
                  {t.aboutDoesNotItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="about-section">
                <h3>{t.aboutAudienceTitle}</h3>
                <ul className="about-list">
                  {t.aboutAudience.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="about-section">
                <h3>{t.aboutFormatTitle}</h3>
                <ol className="about-list ordered">
                  {t.aboutFormat.map((item, index) => (
                    <li key={item}>{`${index + 1}. ${item}`}</li>
                  ))}
                </ol>
              </div>
            </section>
          )}

          <footer className="footer-note">
            <p>{t.disclaimer}</p>
            <a href={knowledgeMeta.lawPortal} target="_blank" rel="noreferrer">
              {knowledgeMeta.lawPortal}
            </a>
          </footer>
        </section>
      </main>
    </div>
  );
}

export default App;
