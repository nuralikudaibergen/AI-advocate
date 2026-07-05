import { constitutionArticles, lawTopics } from '../data/legalKnowledge.js';

const outsideCountryMarkers = [
  'россия',
  'рф',
  'москва',
  'сша',
  'узбекистан',
  'кыргызстан',
  'европа',
  'украина',
  'russia',
  'usa',
];

// Темы, по которым сервис НЕ предоставляет информацию (п. 2 ТЗ: «Не делаем»).
// Используются как refusal-pattern, чтобы не отвечать и не перенаправлять к юристу
// по темам, которые сервис не покрывает.
const notCoveredMarkersRu = [
  'уголовн',
  'преступлени',
  'задержани по подозрению',
  'мошенничеств',
  'хищени',
  'кража',
  'наркотик',
  'взятк',
  'налогов спор',
  'налоговая проверк',
  'международн',
  'гражданств иностранн',
  'банкротств',
  'несостоятельн',
  'суд представительств',
  'представительств в суд',
  'незаконн схем',
  'уклонени от налог',
];

const notCoveredMarkersKk = [
  'қылмыстық',
  'қылмыс',
  'ұрлық',
  'алаяқтық',
  'есірткі',
  'пара',
  'салық дау',
  'салық тексеру',
  'халықаралық',
  'шетел азаматтығы',
  'банкроттық',
  'сотта өкілдік',
  'заңсыз схема',
  'салықтан жалтару',
];

const safetyMarkersRu = [
  'избили',
  'избзили',
  'побили',
  'ударили',
  'напали',
  'избиен',
  'побои',
  'телесн',
  'насили',
  'угрож',
  'угроза',
];

const safetyMarkersKk = [
  'ұрып',
  'соқты',
  'сабады',
  'зәбір',
  'зорлық',
  'қорқыт',
  'қауіп',
];

const notCoveredTitleRu = 'Сервис не покрывает эту тему';
const notCoveredTitleKk = 'Сервис бұл тақырыпты қамтымайды';

const notCoveredAnswerRu =
  'ZAN AI не предоставляет информацию по этой теме. Сервис работает с трудовыми, семейными, потребительскими, жилищными, административными вопросами и обращениями в госорганы. По вашему вопросу рекомендуется обратиться к профильному специалисту.';
const notCoveredAnswerKk =
  'ZAN AI бұл тақырып бойынша ақпарат бермейді. Сервис еңбек, отбасы, тұтынушы, тұрғын үй, әкімшілік мәселелері және меморгандарға өтініштер бойынша жұмыс істейді. Сіздің сұрағыңыз бойынша бейінді маманға жүгіну ұсынылады.';

const defaultRu =
  'В подключенном корпусе не найдено прямой нормы по вашему вопросу. Переформулируйте факты короче: кто, что сделал, когда, где и какой результат нужен.';
const defaultKk =
  'Қосылған корпуста сұрағыңыз бойынша тікелей норма табылмады. Фактілерді қысқаша қайта жазыңыз: кім, не істеді, қашан, қайда және қандай нәтиже керек.';

const normalize = (value) =>
  value
    .toLowerCase()
    .replace(/[.,!?;:()[\]{}"'`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const scoreArticle = (article, query, language) => {
  const fields =
    language === 'kk'
      ? [article.titleKk, article.textKk, article.plainKk, ...article.keywordsKk]
      : [article.titleRu, article.textRu, article.plainRu, ...article.keywordsRu];

  const haystack = normalize(fields.join(' '));
  const words = normalize(query).split(' ').filter(Boolean);
  const keywordHits = words.reduce((score, word) => {
    if (word.length < 3) return score;
    return haystack.includes(word) ? score + 1 : score;
  }, 0);

  const explicitArticle = new RegExp(`\\b${article.article}\\b`).test(query) ? 4 : 0;
  const keywordExact = (language === 'kk' ? article.keywordsKk : article.keywordsRu).reduce(
    (score, keyword) => (query.includes(normalize(keyword)) ? score + 3 : score),
    0,
  );

  return keywordHits + explicitArticle + keywordExact;
};

export function findRelevantArticles(query, language = 'ru', limit = 4) {
  const normalized = normalize(query);
  return constitutionArticles
    .map((article) => ({ article, score: scoreArticle(article, normalized, language) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.article.article - b.article.article)
    .slice(0, limit)
    .map((item) => item.article);
}

export function findRelatedTopic(query, language = 'ru') {
  const normalized = normalize(query);
  return lawTopics.find((topic) => {
    const keywords = language === 'kk' ? topic.keywordsKk : topic.keywordsRu;
    return keywords.some((keyword) => normalized.includes(normalize(keyword)));
  });
}

const emptyResult = (language) => {
  if (language === 'kk') {
    return {
      type: 'empty',
      title: 'Сұрақты немесе жағдайды жазыңыз',
      shortAnswer: '',
      explanation: 'Мысалы: "Мені жұмыстан ескертусіз шығарды" немесе "Меморган өтінішке жауап бермейді".',
      answer: 'Мысалы: "Мені жұмыстан ескертусіз шығарды" немесе "Меморган өтінішке жауап бермейді".',
      citations: [],
      steps: [],
      articles: [],
      topic: null,
    };
  }
  return {
    type: 'empty',
    title: 'Напишите вопрос или ситуацию',
    shortAnswer: '',
    explanation: 'Например: «Меня уволили без предупреждения» или «Госорган не отвечает на обращение».',
    answer: 'Например: «Меня уволили без предупреждения» или «Госорган не отвечает на обращение».',
    citations: [],
    steps: [],
    articles: [],
    topic: null,
  };
};

const notCoveredResult = (language) => {
  if (language === 'kk') {
    return {
      type: 'not-covered',
      title: notCoveredTitleKk,
      shortAnswer: '',
      explanation: notCoveredAnswerKk,
      answer: notCoveredAnswerKk,
      citations: [],
      steps: [],
      articles: [],
      topic: null,
    };
  }
  return {
    type: 'not-covered',
    title: notCoveredTitleRu,
    shortAnswer: '',
    explanation: notCoveredAnswerRu,
    answer: notCoveredAnswerRu,
    citations: [],
    steps: [],
    articles: [],
    topic: null,
  };
};

const safetyResult = (language) => {
  if (language === 'kk') {
    return {
      type: 'safety',
      title: 'Қауіпсіздік бірінші орында',
      shortAnswer: 'Егер қауіп әлі бар болса, 102 немесе 112 нөміріне қоңырау шалыңыз және қауіпсіз жерге шығыңыз.',
      explanation:
        'Егер сізге күш қолданылса немесе қауіп төніп тұрса, алдымен қауіпсіздікті қамтамасыз ету керек. Бұл ақпараттық нұсқаулық, заңи кеңес емес.',
      answer:
        'Егер қауіп әлі бар болса, 102 немесе 112 нөміріне қоңырау шалыңыз және қауіпсіз жерге шығыңыз. Жарақат болса, жедел жәрдем шақырып немесе травмпунктке барып, жарақатты медициналық түрде тіркетіңіз. Оқиға уақыты, орны, куәлар, фото/видео, хаттар және медициналық құжаттарды сақтаңыз. Полицияға арыз беріп, тіркеу нөмірін немесе талон-хабарламаны сұраңыз.',
      citations: [],
      steps: [
        'Қазір қауіп болса: 102 немесе 112.',
        'Жарақатты дәрігерге көрсетіп, анықтама алыңыз.',
        'Фото, видео, хаттар, куәлар және уақыт/орын деректерін сақтаңыз.',
        'Полицияға арыз беріп, тіркеу нөмірін сұраңыз.',
      ],
      articles: [],
      topic: null,
    };
  }

  return {
    type: 'safety',
    title: 'Сначала безопасность',
    shortAnswer: 'Если опасность сохраняется, уйдите в безопасное место и звоните 102 или 112.',
    explanation:
      'Если вас избили, напали на вас или угрожают, сначала нужно обеспечить безопасность и зафиксировать вред. Это информационные шаги, не юридическая консультация.',
    answer:
      'Если опасность сохраняется, уйдите в безопасное место и звоните 102 или 112. Если есть травмы, вызовите скорую или обратитесь в травмпункт, чтобы зафиксировать повреждения. Сохраните доказательства: фото, видео, переписку, данные свидетелей, время и место события. Подайте заявление в полицию и попросите регистрационный номер или талон-уведомление.',
    citations: [],
    steps: [
      'Если опасность есть сейчас: 102 или 112.',
      'Обратитесь к врачу и зафиксируйте травмы.',
      'Сохраните фото, видео, переписку, данные свидетелей, дату и место.',
      'Подайте заявление в полицию и попросите регистрационный номер или талон-уведомление.',
    ],
    articles: [],
    topic: null,
  };
};

const outOfScopeResult = (language) => {
  if (language === 'kk') {
    return {
      type: 'out-of-scope',
      title: 'Құқықтық шектеу',
      shortAnswer: 'Мен тек Қазақстан Республикасының заңнамасы бойынша жауап беремін.',
      explanation: 'Басқа елдің құқығы бойынша ZAN AI ақпарат бермейді. Қазақстанға қатысты фактілерді жазыңыз.',
      answer:
        'ZAN AI тек Қазақстан Республикасының заңнамасы бойынша жұмыс істейді. Басқа елдің құқығы бойынша жауап бермейді.',
      citations: [],
      steps: [
        'Қазақстанға қатысты фактілерді жазыңыз.',
        'Нақты органды, қаланы және күндерді көрсетіңіз.',
      ],
      articles: [],
      topic: null,
    };
  }
  return {
    type: 'out-of-scope',
    title: 'Ограничение по юрисдикции',
    shortAnswer: 'ZAN AI отвечает только по законодательству Республики Казахстан.',
    explanation: 'По праву другой страны ZAN AI информацию не предоставляет. Опишите факты, относящиеся к Казахстану.',
    answer:
      'ZAN AI работает только по законодательству Республики Казахстан. По праву другой страны информация не предоставляется.',
    citations: [],
    steps: [
      'Опишите факты, относящиеся к Казахстану.',
      'Укажите орган, город и даты.',
    ],
    articles: [],
    topic: null,
  };
};

const noSourceResult = (language) => {
  if (language === 'kk') {
    return {
      type: 'no-source',
      title: 'Корпуста тікелей норма табылмады',
      shortAnswer: 'Бұл сұраққа тікелей норма табылмады.',
      explanation:
        'Қосылған корпуста бұл сұраққа тікелей жауап табылмады.',
      answer: defaultKk,
      citations: [],
      steps: [
        'Фактілерді қысқаша қайта жазыңыз.',
        'Қай орган немесе тұлға әрекет еткенін көрсетіңіз.',
        'Бейінді маманға өтінім қалдырыңыз.',
      ],
      articles: [],
      topic: null,
    };
  }
  return {
    type: 'no-source',
    title: 'Прямая норма в корпусе не найдена',
    shortAnswer: 'Прямой нормы по вашему вопросу в подключенном корпусе не найдено.',
    explanation:
      'В подключенном корпусе нет прямого ответа на этот вопрос.',
    answer: defaultRu,
    citations: [],
    steps: [
      'Переформулируйте факты коротко.',
      'Укажите, какой орган или человек действовал.',
      'Обратитесь к профильному специалисту.',
    ],
    articles: [],
    topic: null,
  };
};

export function buildLegalAnswer(query, language = 'ru') {
  const trimmed = (query || '').trim();
  if (!trimmed) return emptyResult(language);

  const normalized = normalize(trimmed);

  const safetyMarkers = language === 'kk' ? safetyMarkersKk : safetyMarkersRu;
  if (safetyMarkers.some((marker) => normalized.includes(marker))) {
    return safetyResult(language);
  }

  // 1. Refusal-pattern по запрещённым темам (п. 2 ТЗ: «Не делаем»).
  //    Проверяется ДО юрисдикции, чтобы по темам вроде «уголовное дело в РК»
  //    пользователь получа refusal «не покрывает», а не уход в юрисдикцию.
  const notCoveredMarkers = language === 'kk' ? notCoveredMarkersKk : notCoveredMarkersRu;
  if (notCoveredMarkers.some((marker) => normalized.includes(marker))) {
    return notCoveredResult(language);
  }

  // 2. Юрисдикционный guard.
  const isKazakhstan = !outsideCountryMarkers.some((marker) => normalized.includes(marker));
  if (!isKazakhstan) return outOfScopeResult(language);

  const articles = findRelevantArticles(normalized, language);
  const topic = findRelatedTopic(normalized, language);
  const topicArticles = topic
    ? topic.constitutionalArticles
        .map((articleNo) => constitutionArticles.find((article) => article.article === articleNo))
        .filter(Boolean)
    : [];
  const mergedArticles = [...articles, ...topicArticles].filter(
    (article, index, array) => array.findIndex((item) => item.article === article.article) === index,
  );

  if (mergedArticles.length === 0) return noSourceResult(language);

  const citations = mergedArticles.map((article) => `[ст. ${article.article}]`);
  const main = mergedArticles[0];

  // Структура ответа по п. 10 ТЗ: краткий вывод → объяснение → нормы → шаги → дисклеймер.
  if (language === 'kk') {
    const topicLine = topic
      ? `Бұл жағдай "${topic.nameKk}" тақырыбына ұқсайды.`
      : 'Сұраққа қатысты конституциялық нормалар табылды.';
    return {
      type: topic ? 'law-topic' : 'constitution',
      title: 'Құқықтық бағдар',
      shortAnswer: `Негізгі тірек - ${main.article}-бап. ${main.plainKk}`,
      explanation: `${topicLine} ${main.plainKk} Жауап тек табылған нормаларға сүйенеді: ${citations.join(', ')}.`,
      answer: `Негізгі тірек - ${main.article}-бап: ${main.plainKk} Жауап тек табылған нормаларға сүйенеді: ${citations.join(', ')}.`,
      citations,
      steps: [
        'Фактілерді, күндерді, қатысушыларды және дәлелдерді бір тізімге жинаңыз.',
        'Мемлекеттік органнан немесе ұйымнан жазбаша негіз сұраңыз.',
        `Өтініште ${citations.join(', ')} көрсетіп, нақты талап жазыңыз.`,
        'Процедуралық мерзімдер мен құжаттарды бейінді маманмен тексеріңіз.',
      ],
      articles: mergedArticles,
      topic,
    };
  }

  const topicLine = topic
    ? `Ситуация похожа на тему «${topic.nameRu}».`
    : 'По вопросу найдены релевантные конституционные нормы.';
  return {
    type: topic ? 'law-topic' : 'constitution',
    title: 'Правовой ориентир',
    shortAnswer: `Главная опора - статья ${main.article}. ${main.plainRu}`,
    explanation: `${topicLine} ${main.plainRu} Ответ основан только на найденных нормах: ${citations.join(', ')}.`,
    answer: `Главная опора - статья ${main.article}: ${main.plainRu} Ответ основан только на найденных нормах: ${citations.join(', ')}.`,
    citations,
    steps: [
      'Соберите факты, даты, участников и доказательства в один список.',
      'Запросите у органа или организации письменное правовое основание.',
      `В обращении укажите ${citations.join(', ')} и сформулируйте конкретное требование.`,
      'Процессуальные сроки и документы проверьте с профильным специалистом.',
    ],
    articles: mergedArticles,
    topic,
  };
}

export function analyzeDocument(text, language = 'ru') {
  const normalized = normalize(text);
  const risks = [];

  const checks = [
    {
      ok: normalized.includes('кому') || normalized.includes('адресат') || normalized.includes('кімге'),
      ru: 'Не видно адресата обращения.',
      kk: 'Өтініш адресаты көрінбейді.',
    },
    {
      ok: /\b(20\d{2}|202\d|203\d)\b/.test(normalized) || normalized.includes('дата') || normalized.includes('күні'),
      ru: 'Не указана дата или период события.',
      kk: 'Оқиға күні немесе кезеңі көрсетілмеген.',
    },
    {
      ok: normalized.includes('прошу') || normalized.includes('требую') || normalized.includes('сұраймын'),
      ru: 'Нет четкой просьбы или требования.',
      kk: 'Нақты өтініш немесе талап жоқ.',
    },
    {
      ok: normalized.includes('прилож') || normalized.includes('доказ') || normalized.includes('қоса') || normalized.includes('дәлел'),
      ru: 'Не перечислены доказательства или приложения.',
      kk: 'Дәлелдемелер немесе қосымшалар көрсетілмеген.',
    },
    {
      ok: !/(идиот|дурак|мошенник|қорла|алаяқ)/i.test(text),
      ru: 'Есть эмоциональные или оскорбительные формулировки: лучше заменить фактами.',
      kk: 'Эмоциялық немесе қорлау сөздері бар: оларды фактілермен ауыстырған дұрыс.',
    },
  ];

  checks.forEach((check) => {
    if (!check.ok) risks.push(language === 'kk' ? check.kk : check.ru);
  });

  const relevant = findRelevantArticles(text, language, 3);

  return {
    status:
      risks.length === 0
        ? language === 'kk'
          ? 'Құжат құрылымы жақсы көрінеді'
          : 'Структура документа выглядит устойчиво'
        : language === 'kk'
          ? 'Құжатта түзетуді қажет ететін тұстар бар'
          : 'В документе есть места для усиления',
    risks,
    articles: relevant,
  };
}

export function buildDocument(template, values, language = 'ru') {
  const name = values.name || (language === 'kk' ? 'Өтініш беруші' : 'Заявитель');
  const target = values.target || (language === 'kk' ? 'Құзырлы органға' : 'В компетентный орган');
  const facts = values.facts || (language === 'kk' ? 'Жағдай сипатталмаған.' : 'Ситуация не описана.');
  const demand = values.demand || (language === 'kk' ? 'Тексеру жүргізуді сұраймын.' : 'Прошу провести проверку.');
  const answer = buildLegalAnswer(facts, language);
  const citations = answer.citations.length ? answer.citations.join(', ') : '[ст. 13]';

  if (language === 'kk') {
    return `${target}

${name} атынан

${template}

Мән-жайлар:
${facts}

Құқықтық негіз:
Осы өтініш ҚР заңнамасы нормаларына сүйенеді: ${citations}.

Өтініш:
${demand}

Қосымшалар:
1. Дәлелдемелер көшірмелері.
2. Байланыс деректері.

Күні: ____________    Қолы: ____________`;
  }

  return `${target}

от ${name}

${template}

Обстоятельства:
${facts}

Правовое основание:
Настоящее обращение основано на нормах законодательства РК: ${citations}.

Прошу:
${demand}

Приложения:
1. Копии доказательств.
2. Контактные данные.

Дата: ____________    Подпись: ____________`;
}
