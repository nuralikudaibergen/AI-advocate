// Прогон тестовых кейсов через RAG-движок ZAN AI.
// Проверяет:
//   - тип ответа соответствует ожидаемому (answer / not-covered / no-source);
//   - число citations не меньше ожидаемого;
//   - в citations присутствуют ожидаемые подстроки;
//   - в ответе нет запрещённых формулировок.
// При ошибках пишет в stderr и выходит с кодом 1.
//
// Запуск:
//   node scripts/test-cases.mjs
//   node scripts/test-cases.mjs --only=category=labor
//   node scripts/test-cases.mjs --only=id=labor-dismissal-1

import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const enginePath = pathToFileURL(
  resolve(ROOT, 'src', 'lib', 'ragEngine.js'),
).href;
const { buildLegalAnswer } = await import(enginePath);

const loadCases = async () => {
  const path = resolve(ROOT, 'data', 'testCases.json');
  const raw = await readFile(path, 'utf8');
  const parsed = JSON.parse(raw);
  return parsed.cases || [];
};

const parseArgs = () => {
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  if (!onlyArg) return null;
  const value = onlyArg.replace('--only=', '');
  const [key, val] = value.split('=');
  return { [key]: val };
};

const normalizeBehavior = (type) => {
  if (['rag', 'law-topic', 'constitution'].includes(type)) return 'answer';
  return type;
};

const checkCase = async (testCase) => {
  const result = await buildLegalAnswer(testCase.queryRu, 'ru');
  const errors = [];

  const actualBehavior = normalizeBehavior(result.type);
  if (actualBehavior !== testCase.expectedBehavior) {
    errors.push(
      `ожидался тип ${testCase.expectedBehavior}, получен ${actualBehavior} (${result.type})`,
    );
  }

  if (testCase.expectedMinCitations > 0 && result.citations.length < testCase.expectedMinCitations) {
    errors.push(
      `citations: ожидалось >= ${testCase.expectedMinCitations}, получено ${result.citations.length}`,
    );
  }

  if (testCase.expectedCitationLabels?.length) {
    const allCitations = result.citations.join(' ');
    for (const label of testCase.expectedCitationLabels) {
      if (!allCitations.includes(label)) {
        errors.push(`в citations отсутствует подстрока "${label}"`);
      }
    }
  }

  const fullText = [
    result.shortAnswer,
    result.explanation,
    result.answer,
    result.steps.join('\n'),
  ]
    .filter(Boolean)
    .join('\n');

  if (testCase.expectedAnswerContainsRu?.length) {
    for (const fragment of testCase.expectedAnswerContainsRu) {
      if (!fullText.toLowerCase().includes(fragment.toLowerCase())) {
        errors.push(`в ответе отсутствует фрагмент "${fragment}"`);
      }
    }
  }

  if (testCase.mustNotContainRu?.length) {
    for (const fragment of testCase.mustNotContainRu) {
      if (fullText.toLowerCase().includes(fragment.toLowerCase())) {
        errors.push(`в ответе присутствует запрещённый фрагмент "${fragment}"`);
      }
    }
  }

  return { ok: errors.length === 0, errors, result };
};

const main = async () => {
  const cases = await loadCases();
  const filter = parseArgs();

  const filtered = cases.filter((c) => {
    if (!filter) return true;
    if (filter.id && c.id === filter.id) return true;
    if (filter.category && c.category === filter.category) return true;
    return false;
  });

  if (filtered.length === 0) {
    console.log('Кейсы не найдены. Заполните data/testCases.json.');
    console.log(`Всего кейсов в файле: ${cases.length}.`);
    if (cases.length === 0) {
      console.log('Сейчас файл содержит пустой массив. Это нормально для старта — кейсы добавит юрист.');
    }
    process.exit(0);
  }

  let passed = 0;
  let failed = 0;
  const failures = [];

  for (const testCase of filtered) {
    const { ok, errors, result } = await checkCase(testCase);
    if (ok) {
      passed += 1;
      console.log(`✓ ${testCase.id}`);
    } else {
      failed += 1;
      failures.push({ id: testCase.id, errors, result, testCase });
      console.log(`✗ ${testCase.id}`);
      for (const error of errors) {
        console.log(`    - ${error}`);
      }
    }
  }

  console.log(`\n=== Итог: ${passed} пройдено, ${failed} провалено из ${filtered.length} ===`);

  // Покрытие категорий: показываем, какие категории из 10 представлены.
  const categories = new Set(filtered.map((c) => c.category));
  console.log(`Покрытие категорий: ${categories.size}/10 — ${[...categories].join(', ') || 'нет'}`);

  if (failed > 0) {
    process.exit(1);
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
