"use client";

// Демо клінінгу «Фрешка»: звіт власнику на одному екрані (звернення, відповіді агента, конверсія, виручка, бригади),
// кабінет майстра на телефоні, а також прибуток із витратами, зарплати бригад і прайс.
// Бекенду немає: виконані виїзди, ціни, витрати й виплати зберігаються в localStorage й одразу видно у звіті.
import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";

type Expense = { id: string; name: string; amount: number };
type Db = { done: number[]; prices: number[]; expenses: Expense[]; pct: number[]; paid: boolean[]; goal: number };

// Періоди: сьогодні, 7 днів, 30 днів. Множник масштабує базовий «день» у детерміновані цифри
const SCALE = [1, 7, 30];
// Звернення за годинами 8:00–21:00+ за базовий день: [записані, без запису, без відповіді].
// Записаних разом 14 - стільки ж, скільки виїздів у бригад, щоб конверсія й виручка сходилися
const HOURS: [number, number, number][] = [[0, 1, 0], [1, 0, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0], [1, 0, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0], [2, 1, 0], [2, 1, 1], [1, 1, 0], [1, 0, 0], [0, 1, 0]];
// Бригади за базовий день: [виїздів, завантаження %, оцінка, виручка $ за базовими цінами].
// Виручка разом 710 = сума MIX × BASE, тож прайс і звіт показують ту саму виручку
const CREWS: [number, number, number, number][] = [[4, 91, 4.9, 208], [4, 86, 4.8, 190], [3, 72, 4.7, 166], [3, 54, 4.9, 146]];
// Базові ціни послуг $ і скільки таких виїздів за базовий день (разом 14, як у бригад)
const BASE = [45, 120, 35, 60, 40];
const MIX = [5, 1, 3, 3, 2];
// Виїзди майстра на сьогодні: [послуга, час]
const JOBS: [number, string][] = [[3, "9:00"], [0, "13:00"], [2, "17:00"]];

const T = {
  uk: {
    brand: "Фрешка",
    tagline: "Клінінг · звіт власнику",
    demoBar: "Демо-платформа",
    tabs: ["Звіт", "Прибуток", "Зарплати", "Прайс"],
    periods: ["Сьогодні", "7 днів", "30 днів"],
    kpi: ["Без відповіді", "Перша відповідь", "Звернення → запис", "Виручка"],
    kpiSub: [(a: number, b: number) => `${a} з ${b} звернень`, () => "агент відповідає цілодобово", (a: number, b: number) => `${a} з ${b}`, (n: number) => `${n} виїздів`],
    sec: "с",
    byHour: "Звернення за годинами",
    legend: ["записані", "без запису", "без відповіді"],
    hourNote: "Пік звернень увечері, після 18:00. Агент відповідає і в ці години, і вночі.",
    crews: "Бригади",
    cols: ["Бригада", "Виїздів", "Завантаження", "Оцінка", "Виручка"],
    crewNames: ["Денис, Аня", "Олена, Марта", "Ігор, Тарас", "Ніна"],
    agent: "Агент",
    agentKv: ["Розмов", "Записав сам", "Передав людині", "Зібрав відгуків"],
    phone: "Кабінет майстра на телефоні",
    phoneHint: "Завершіть виїзд, і виручка у звіті за сьогодні зросте",
    master: "Ігор",
    jobsToday: (n: number) => `${n} виїзди сьогодні`,
    addrs: ["Печерськ", "Адреса клієнта", "Теремки"],
    services: ["Підтримувальне прибирання", "Генеральне прибирання", "Миття вікон", "Хімчистка дивана", "Чистка килимів"],
    finish: "Завершити",
    done: "виконано",
    now: "Зараз",
    crewCard: "Бригада",
    perDay: "Виручка за останні 7 днів",
    days: ["Ср", "Чт", "Пт", "Сб", "Нд", "Пн", "Вт"],
    close: "Закрити",
    sortBy: "Сортувати за",
    // Прибуток
    profitKpi: ["Виручка", "Зарплати бригад", "Витрати", "Прибуток"],
    margin: (n: number) => `маржа ${n}%`,
    expenses: "Витрати на місяць",
    expensesHint: "За обраний період береться пропорційна частина.",
    expName: "Стаття витрат",
    expAmount: "Сума на місяць, $",
    addExp: "Додати",
    del: "Видалити",
    expErr: "Вкажіть назву й суму більше нуля.",
    defaultExpenses: [["Засоби й хімія", 420], ["Пальне й таксі", 380], ["Реклама", 300], ["Програма й агент", 90]] as [string, number][],
    goal: "План виручки на місяць",
    goalOf: (a: string, b: string) => `${a} з ${b} за 30 днів`,
    // Зарплати
    payHint: "Бригада отримує відсоток від своєї виручки за обраний період.",
    pct: "Відсоток",
    payout: "До виплати",
    revenue: "Виручка",
    pay: "Позначити виплаченим",
    paid: "✓ Виплачено",
    payTotals: ["Виручка бригад", "Фонд зарплат", "До виплати ще"],
    // Прайс
    priceHint: "Змініть ціну: виручка у звіті, зарплати, прибуток і суми в кабінеті майстра перерахуються.",
    perJob: "за виїзд",
    jobsFor: (n: number) => `виїздів: ${n}`,
    avg: "Середній чек",
    demo: "Демо-проєкт. Дані вигадані, зміни зберігаються лише у вашому браузері.",
    reset: "Скинути демо",
    site: "Сайт розробника",
  },
  en: {
    brand: "Freshka",
    tagline: "Cleaning · owner report",
    demoBar: "Demo platform",
    tabs: ["Report", "Profit", "Payroll", "Price list"],
    periods: ["Today", "7 days", "30 days"],
    kpi: ["Unanswered", "First reply", "Request → booking", "Revenue"],
    kpiSub: [(a: number, b: number) => `${a} of ${b} requests`, () => "the agent replies 24/7", (a: number, b: number) => `${a} of ${b}`, (n: number) => `${n} jobs`],
    sec: "s",
    byHour: "Requests by hour",
    legend: ["booked", "not booked", "unanswered"],
    hourNote: "Requests peak in the evening, after 18:00. The agent replies then and at night too.",
    crews: "Crews",
    cols: ["Crew", "Jobs", "Load", "Rating", "Revenue"],
    crewNames: ["Denys, Anya", "Olena, Marta", "Ihor, Taras", "Nina"],
    agent: "Agent",
    agentKv: ["Chats", "Booked on its own", "Handed to a human", "Reviews collected"],
    phone: "Crew app on a phone",
    phoneHint: "Finish a job and today's revenue in the report goes up",
    master: "Ihor",
    jobsToday: (n: number) => `${n} jobs today`,
    addrs: ["Pechersk", "Client address", "Teremky"],
    services: ["Regular cleaning", "Deep cleaning", "Window cleaning", "Sofa dry cleaning", "Carpet cleaning"],
    finish: "Finish",
    done: "done",
    now: "Now",
    crewCard: "Crew",
    perDay: "Revenue, last 7 days",
    days: ["Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Tue"],
    close: "Close",
    sortBy: "Sort by",
    profitKpi: ["Revenue", "Crew payroll", "Expenses", "Profit"],
    margin: (n: number) => `margin ${n}%`,
    expenses: "Monthly expenses",
    expensesHint: "A proportional share is taken for the selected period.",
    expName: "Expense item",
    expAmount: "Monthly amount, $",
    addExp: "Add",
    del: "Delete",
    expErr: "Enter a name and an amount above zero.",
    defaultExpenses: [["Supplies and chemicals", 420], ["Fuel and taxis", 380], ["Advertising", 300], ["Software and agent", 90]] as [string, number][],
    goal: "Monthly revenue target",
    goalOf: (a: string, b: string) => `${a} of ${b} over 30 days`,
    payHint: "A crew gets a share of its own revenue for the selected period.",
    pct: "Share",
    payout: "To pay",
    revenue: "Revenue",
    pay: "Mark as paid",
    paid: "✓ Paid",
    payTotals: ["Crew revenue", "Payroll", "Still to pay"],
    priceHint: "Change a price: report revenue, payroll, profit and the crew app totals are recalculated.",
    perJob: "per job",
    jobsFor: (n: number) => `jobs: ${n}`,
    avg: "Average job",
    demo: "Demo project. Data is made up; changes stay in your browser only.",
    reset: "Reset demo",
    site: "Developer's site",
  },
};

const money = (n: number, lang: string) => (n >= 10000 ? `$${(n / 1000).toFixed(1)}k` : `$${n.toLocaleString(lang === "en" ? "en-US" : "uk-UA").replace(/ /g, " ")}`);
// Невелике детерміноване «коливання» по днях, щоб графік бригади не був рівним
const wobble = (crew: number, day: number) => 0.75 + (((crew * 7 + day * 13) % 10) / 10) * 0.5;
const mixSum = (prices: number[]) => MIX.reduce((s, n, i) => s + n * prices[i], 0);
const fresh = (lang: "uk" | "en"): Db => ({
  done: [0],
  prices: [...BASE],
  expenses: T[lang].defaultExpenses.map(([name, amount], i) => ({ id: `e${i}`, name, amount })),
  pct: [40, 40, 40, 40],
  paid: [false, false, false, false],
  goal: 20000,
});

export function Freshka({ locale }: { locale: string }) {
  const lang = locale === "en" ? "en" : "uk";
  const t = T[lang];
  const key = `freshka:${lang}:v2`;

  const [db, setDb] = useState<Db>(() => fresh(lang));
  const { done, prices, expenses, pct, paid, goal } = db;
  const [tab, setTab] = useState(0);
  const [period, setPeriod] = useState(1);
  const [sort, setSort] = useState(4);
  const [hover, setHover] = useState<number | null>(null);
  const [crewOpen, setCrewOpen] = useState<number | null>(null);
  const [expForm, setExpForm] = useState({ name: "", amount: "" });
  const [expErr, setExpErr] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    try {
      const s = JSON.parse(raw);
      const nums = (a: unknown, n: number) => Array.isArray(a) && a.length === n && a.every((v) => typeof v === "number" && v >= 0);
      const ok =
        Array.isArray(s?.done) && s.done.every((i: number) => JOBS[i]) &&
        nums(s.prices, BASE.length) && nums(s.pct, 4) &&
        Array.isArray(s.paid) && s.paid.length === 4 &&
        Array.isArray(s.expenses) && s.expenses.every((e: Expense) => typeof e?.id === "string" && typeof e.name === "string" && typeof e.amount === "number") &&
        typeof s.goal === "number";
      if (!ok) throw 0;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- одноразове читання localStorage після монтування
      setDb(s);
    } catch {
      localStorage.removeItem(key);
    }
  }, [key]);

  const save = (patch: Partial<Db>) => {
    const next = { ...db, ...patch };
    setDb(next);
    localStorage.setItem(key, JSON.stringify(next));
  };
  const finish = (i: number) => save({ done: [...done, i] });
  const clampNum = (v: string, max: number) => Math.max(0, Math.min(max, Math.round(+v) || 0));

  const k = SCALE[period];
  // Ціни з прайсу масштабують базову виручку бригад
  const factor = mixSum(prices) / mixSum(BASE);
  // Виконані на телефоні виїзди додаються до бригади Ігоря (індекс 2) і до виручки за будь-який період
  const extra = done.filter((i) => i > 0).reduce((s, i) => s + prices[JOBS[i][0]], 0);
  const extraJobs = done.filter((i) => i > 0).length;
  const extraFor = (svc: number) => done.filter((i) => i > 0 && JOBS[i][0] === svc).length;
  const crewsFor = (k: number) => CREWS.map(([j, l, r, m], i) => ({ i, cells: [0, j * k + (i === 2 ? extraJobs : 0), l, r, Math.round(m * k * factor) + (i === 2 ? extra : 0)] }));
  const hours = HOURS.map(([a, b, c]) => [a * k, b * k, period === 0 ? c : c * Math.ceil(k / 3)] as [number, number, number]);
  const total = hours.reduce((s, h) => s + h[0] + h[1] + h[2], 0);
  const booked = hours.reduce((s, h) => s + h[0], 0);
  const unanswered = hours.reduce((s, h) => s + h[2], 0);
  const crews = crewsFor(k);
  const jobs = crews.reduce((s, c) => s + c.cells[1], 0);
  const revenue = crews.reduce((s, c) => s + c.cells[4], 0);
  const max = Math.max(...hours.map((h) => h[0] + h[1] + h[2]));
  const sorted = [...crews].sort((a, b) => (sort === 0 ? a.i - b.i : b.cells[sort] - a.cells[sort]));
  const agent = [total, Math.round(booked * 0.94), Math.max(1, Math.round(total * 0.07)), Math.round(jobs * 0.52)];

  // Прибуток і зарплати за обраний період
  const payouts = crews.map((c) => Math.round((c.cells[4] * pct[c.i]) / 100));
  const payroll = payouts.reduce((s, p) => s + p, 0);
  const costs = Math.round((expenses.reduce((s, e) => s + e.amount, 0) * k) / 30);
  const profit = revenue - payroll - costs;
  const month = crewsFor(30).reduce((s, c) => s + c.cells[4], 0);
  const addExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = clampNum(expForm.amount, 99999);
    if (!expForm.name.trim() || amount <= 0) return setExpErr(true);
    save({ expenses: [...expenses, { id: `e${Date.now()}`, name: expForm.name.trim(), amount }] });
    setExpForm({ name: "", amount: "" });
    setExpErr(false);
  };

  const kpis: [string, string][] = [
    [`${Math.round((unanswered / total) * 100)}%`, t.kpiSub[0](unanswered, total)],
    [`24 ${t.sec}`, t.kpiSub[1](0, 0)],
    [`${Math.round((booked / total) * 100)}%`, t.kpiSub[2](booked, total)],
    [money(revenue, lang), t.kpiSub[3](jobs, 0)],
  ];

  const muted = "text-[#8f8f88]";
  const panel = "rounded-[22px] border border-white/[0.08] bg-[#141414] p-5";
  const field = "h-11 w-full min-w-0 rounded-xl border border-white/10 bg-[#0f0f0f] px-3 text-sm outline-none placeholder:text-[#8f8f88] focus:border-[#c8f560]";
  const lime = "inline-flex h-11 items-center justify-center rounded-xl bg-[#c8f560] px-4 text-sm font-semibold text-[#0a0a0a] transition hover:brightness-105";
  const ghost = "inline-flex h-11 items-center justify-center rounded-xl border border-white/15 px-4 text-sm transition hover:border-white/40";
  const open = crewOpen !== null ? crews[crewOpen] : null;
  const current = JOBS.findIndex((_, i) => !done.includes(i));
  const per = t.periods[period].toLowerCase();

  return (
    <div className="min-h-svh bg-[#0a0a0a] text-[#f2f2ee]">
      <div className="flex flex-wrap items-center gap-3 bg-[#c8f560] px-4 py-2 text-sm text-[#0a0a0a] sm:px-6">
        <span className="font-medium">{t.demoBar}</span>
        <Link href="/cases" className="ml-auto inline-flex min-h-10 items-center underline-offset-4 hover:underline">← {t.site}</Link>
      </div>

      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-4 sm:px-7">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-[#c8f560] font-bold text-[#0a0a0a]">{t.brand[0]}</span>
          <span><span className="block font-semibold">{t.brand}</span><span className={`block text-xs ${muted}`}>{t.tagline}</span></span>
        </div>
        <nav aria-label={t.brand} className="order-last flex w-full gap-1 flex-wrap lg:order-none lg:w-auto">
          {t.tabs.map((n, i) => (
            <button key={n} type="button" aria-current={tab === i ? "page" : undefined} onClick={() => setTab(i)} className={`h-10 shrink-0 rounded-xl px-3.5 text-sm font-medium transition-colors ${tab === i ? "bg-white/[0.1] text-[#f2f2ee]" : `${muted} hover:text-[#f2f2ee]`}`}>{n}</button>
          ))}
        </nav>
        <div role="group" aria-label={t.periods.join(", ")} className="flex gap-1 rounded-2xl bg-[#141414] p-1">
          {t.periods.map((p, i) => (
            <button key={p} type="button" aria-pressed={period === i} onClick={() => setPeriod(i)} className="h-10 rounded-xl px-3 text-sm font-medium text-[#8f8f88] aria-pressed:bg-[#c8f560] aria-pressed:text-[#0a0a0a] sm:px-4">{p}</button>
          ))}
        </div>
      </header>

      {tab === 0 && (
        <div className="grid gap-5 p-4 sm:p-7 xl:grid-cols-[1fr_330px]">
          <main className="grid min-w-0 content-start gap-5">
            <h1 className="sr-only">{t.tagline}</h1>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              {kpis.map(([v, sub], i) => (
                <div key={t.kpi[i]} className={`${panel} p-4 sm:p-5`}>
                  <p className={`text-sm ${muted}`}>{t.kpi[i]}</p>
                  <p className="mt-2 text-3xl leading-none font-semibold tracking-tight whitespace-nowrap sm:text-4xl">{v}</p>
                  <p className="mt-2 text-xs text-[#c8f560]">{sub}</p>
                </div>
              ))}
            </div>

            <section className={panel} aria-label={t.byHour}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{t.byHour}</h2>
                <div className={`flex flex-wrap gap-x-3 gap-y-1 text-xs ${muted}`}>
                  {["bg-[#c8f560]", "bg-[#3a3a36]", "bg-[#ff8a5c]"].map((c, i) => <span key={c} className="flex items-center gap-1.5"><span className={`size-2 rounded-full ${c}`} />{t.legend[i]}</span>)}
                </div>
              </div>
              <div className="relative mt-5 flex h-44 items-end gap-1.5 sm:gap-2">
                {hours.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`${8 + i}:00 · ${t.legend[0]} ${h[0]}, ${t.legend[1]} ${h[1]}, ${t.legend[2]} ${h[2]}`}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    className="flex h-full flex-1 flex-col-reverse gap-0.5 rounded-md outline-offset-2"
                  >
                    {h.map((v, j) => v > 0 && <span key={j} className={`block w-full rounded-[5px] ${["bg-[#c8f560]", "bg-[#3a3a36]", "bg-[#ff8a5c]"][j]} ${hover !== null && hover !== i ? "opacity-40" : ""}`} style={{ height: `${(v / max) * 100}%` }} />)}
                  </button>
                ))}
                {hover !== null && (
                  <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl border border-white/10 bg-[#1f1f1d] px-3 py-2 text-xs whitespace-nowrap shadow-xl" style={{ left: `${((hover + 0.5) / hours.length) * 100}%` }}>
                    <p className="font-semibold">{8 + hover}:00</p>
                    {hours[hover].map((v, j) => <p key={j} className={muted}>{t.legend[j]}: <span className="text-[#f2f2ee]">{v}</span></p>)}
                  </div>
                )}
              </div>
              <div className={`mt-1.5 flex gap-1.5 text-[10px] sm:gap-2 ${muted}`}>{hours.map((_, i) => <span key={i} className="flex-1 text-center">{i === 13 ? "21+" : 8 + i}</span>)}</div>
              <p className={`mt-3 text-sm ${muted}`}>{t.hourNote}</p>
            </section>

            <section className={panel} aria-label={t.crews}>
              <h2 className="font-semibold">{t.crews}</h2>
              <table className="mt-2 w-full text-sm">
                <thead>
                  <tr>
                    {t.cols.map((c, i) => (
                      <th key={c} scope="col" aria-sort={sort === i ? (i === 0 ? "ascending" : "descending") : undefined} className={`border-b border-white/[0.08] py-2 text-left text-xs font-medium ${muted} ${i === 1 || i === 3 ? "hidden sm:table-cell" : ""}`}>
                        <button type="button" onClick={() => setSort(i)} aria-label={`${t.sortBy}: ${c}`} className={`min-h-11 hover:text-[#f2f2ee] ${sort === i ? "text-[#f2f2ee]" : ""}`}>{c}{sort === i && " ↓"}</button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sorted.map(({ i, cells }) => (
                    <tr key={i} className="border-b border-white/[0.08] last:border-0">
                      <td className="py-3"><button type="button" onClick={() => { setCrewOpen(i); dlg.current?.showModal(); }} className="min-h-11 text-left font-semibold underline-offset-4 hover:underline">{t.crewNames[i]}</button></td>
                      <td className="hidden sm:table-cell">{cells[1]}</td>
                      <td><span className="flex items-center gap-2"><span className="h-1.5 w-12 overflow-hidden rounded-full bg-[#2a2a27] sm:w-20"><span className="block h-full rounded-full bg-[#c8f560]" style={{ width: `${cells[2]}%` }} /></span><span className="text-xs">{cells[2]}%</span></span></td>
                      <td className="hidden sm:table-cell">{cells[3]}</td>
                      <td className="font-semibold">{money(cells[4], lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </main>

          <aside className="grid content-start gap-5">
            <section className={`${panel} px-4 py-6`} aria-label={t.phone}>
              <p className={`mb-1 text-center text-sm ${muted}`}>{t.phone}</p>
              <p className="mb-4 text-center text-xs text-[#c8f560]">{t.phoneHint}</p>
              <div className="mx-auto w-full max-w-[280px] rounded-[38px] border-8 border-[#222] bg-[#0f0f0f] px-3.5 py-5 shadow-[0_30px_60px_rgb(0_0_0/0.6)]">
                <p className={`text-xs ${muted}`}>{t.master}</p>
                <p className="text-lg font-semibold">{t.jobsToday(JOBS.length)}</p>
                {JOBS.map(([svc, at], i) => {
                  const isDone = done.includes(i);
                  const isNow = i === current;
                  return (
                    <div key={at} className={`mt-2.5 rounded-2xl bg-[#1a1a1a] p-3 ${isNow ? "border border-[#c8f560]" : ""} ${isDone ? "opacity-90" : ""}`}>
                      <div className="flex items-center justify-between">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] ${isNow ? "bg-[#c8f560] font-semibold text-[#0a0a0a]" : muted}`}>{isNow ? `${t.now} ${at}` : at}{isDone && ` · ${t.done}`}</span>
                        <span className="font-semibold">${prices[svc]}</span>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold">{t.services[svc]}</p>
                      <p className={`text-xs ${muted}`}>{t.addrs[i]}</p>
                      {isNow && <button type="button" onClick={() => finish(i)} className="mt-2.5 h-10 w-full rounded-xl bg-[#c8f560] text-sm font-semibold text-[#0a0a0a]">✓ {t.finish}</button>}
                    </div>
                  );
                })}
              </div>
            </section>
            <section className={panel} aria-label={t.agent}>
              <h2 className="font-semibold">{t.agent} · {per}</h2>
              <dl className="mt-3 grid gap-2.5 text-sm">
                {agent.map((v, i) => <div key={i} className="flex justify-between"><dt className={muted}>{t.agentKv[i]}</dt><dd className="font-semibold">{v}</dd></div>)}
              </dl>
            </section>
          </aside>
        </div>
      )}

      {tab === 1 && (
        <main className="mx-auto grid max-w-5xl content-start gap-5 p-4 sm:p-7">
          <h1 className="sr-only">{t.tabs[1]}</h1>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {[revenue, payroll, costs, profit].map((v, i) => (
              <div key={t.profitKpi[i]} className={`${panel} p-4 sm:p-5`}>
                <p className={`text-sm ${muted}`}>{t.profitKpi[i]}</p>
                <p className={`mt-2 text-2xl leading-none font-semibold tracking-tight whitespace-nowrap sm:text-3xl ${i === 3 && v < 0 ? "text-[#ff8a5c]" : ""}`}>{v < 0 ? "−" : ""}{money(Math.abs(v), lang)}</p>
                <p className="mt-2 text-xs text-[#c8f560]">{i === 3 ? t.margin(revenue ? Math.round((profit / revenue) * 100) : 0) : per}</p>
              </div>
            ))}
          </div>

          <section className={panel} aria-label={t.goal}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold">{t.goal}</h2>
              <label className="flex items-center gap-2 text-sm">
                <span className="sr-only">{t.goal}</span>
                <span aria-hidden="true">$</span>
                <input type="number" inputMode="numeric" min={0} step={500} value={goal} onChange={(e) => save({ goal: clampNum(e.target.value, 999999) })} className={`${field} w-32`} />
              </label>
            </div>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-[#2a2a27]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={goal ? Math.min(100, Math.round((month / goal) * 100)) : 0} aria-label={t.goal}>
              <span className="block h-full rounded-full bg-[#c8f560] transition-[width]" style={{ width: `${goal ? Math.min(100, (month / goal) * 100) : 0}%` }} />
            </div>
            <p className={`mt-2 text-sm ${muted}`}>{t.goalOf(money(month, lang), money(goal, lang))} · {goal ? Math.round((month / goal) * 100) : 0}%</p>
          </section>

          <section className={panel} aria-label={t.expenses}>
            <h2 className="font-semibold">{t.expenses}</h2>
            <p className={`text-sm ${muted}`}>{t.expensesHint}</p>
            <ul className="mt-3">
              {expenses.map((x) => (
                <li key={x.id} className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] py-2.5 last:border-0">
                  <span className="min-w-0 flex-1 text-sm">{x.name}</span>
                  <label className="flex items-center gap-2 text-sm">
                    <span className="sr-only">{x.name}, {t.expAmount}</span>
                    <span aria-hidden="true">$</span>
                    <input type="number" inputMode="numeric" min={0} value={x.amount} onChange={(e) => save({ expenses: expenses.map((y) => (y.id === x.id ? { ...y, amount: clampNum(e.target.value, 99999) } : y)) })} className={`${field} w-28`} />
                  </label>
                  <button type="button" onClick={() => save({ expenses: expenses.filter((y) => y.id !== x.id) })} aria-label={`${t.del}: ${x.name}`} className={`grid size-11 place-items-center rounded-xl hover:bg-white/[0.06] ${muted}`}>✕</button>
                </li>
              ))}
            </ul>
            <form onSubmit={addExpense} className="mt-4 grid gap-2 sm:grid-cols-[1fr_160px_auto]">
              <label className="grid gap-1 text-xs"><span className={muted}>{t.expName}</span><input value={expForm.name} onChange={(e) => setExpForm({ ...expForm, name: e.target.value })} className={field} /></label>
              <label className="grid gap-1 text-xs"><span className={muted}>{t.expAmount}</span><input type="number" inputMode="numeric" min={1} value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className={field} /></label>
              <button type="submit" className={`${lime} self-end`}>{t.addExp}</button>
            </form>
            {expErr && <p role="alert" className="mt-2 text-sm text-[#ff8a5c]">{t.expErr}</p>}
          </section>
        </main>
      )}

      {tab === 2 && (
        <main className="mx-auto grid max-w-5xl content-start gap-5 p-4 sm:p-7">
          <h1 className="sr-only">{t.tabs[2]}</h1>
          <p className={`text-sm ${muted}`}>{t.payHint}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[revenue, payroll, payouts.reduce((s, p, i) => s + (paid[i] ? 0 : p), 0)].map((v, i) => (
              <div key={t.payTotals[i]} className={`${panel} p-4`}>
                <p className={`text-sm ${muted}`}>{t.payTotals[i]} · {per}</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight">{money(v, lang)}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {crews.map(({ i, cells }) => (
              <article key={i} className={panel}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{t.crewNames[i]}</h2>
                    <p className={`text-xs ${muted}`}>{t.revenue}: {money(cells[4], lang)} · {t.jobsFor(cells[1])}</p>
                  </div>
                  <p className="text-right"><span className={`block text-xs ${muted}`}>{t.payout}</span><span className="text-xl font-semibold">{money(payouts[i], lang)}</span></p>
                </div>
                <label className="mt-3 grid gap-1 text-sm">
                  <span className={`flex justify-between ${muted}`}><span>{t.pct}</span><span className="font-medium text-[#f2f2ee]">{pct[i]}%</span></span>
                  <input type="range" min={20} max={60} step={5} value={pct[i]} disabled={paid[i]} onChange={(e) => save({ pct: pct.map((p, j) => (j === i ? +e.target.value : p)) })} className="h-10 w-full accent-[#c8f560] disabled:opacity-40" />
                </label>
                <button type="button" aria-pressed={paid[i]} onClick={() => save({ paid: paid.map((p, j) => (j === i ? !p : p)) })} className={`${paid[i] ? ghost : lime} mt-2 w-full`}>{paid[i] ? t.paid : t.pay}</button>
              </article>
            ))}
          </div>
        </main>
      )}

      {tab === 3 && (
        <main className="mx-auto grid max-w-5xl content-start gap-5 p-4 sm:p-7 lg:grid-cols-[1fr_260px]">
          <section className={panel} aria-label={t.tabs[3]}>
            <h1 className="font-semibold">{t.tabs[3]}</h1>
            <p className={`text-sm ${muted}`}>{t.priceHint}</p>
            <ul className="mt-3">
              {t.services.map((s, i) => (
                <li key={s} className="flex flex-wrap items-center gap-3 border-b border-white/[0.08] py-3 last:border-0">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{s}</span>
                    <span className={`block text-xs ${muted}`}>{per} · {t.jobsFor(MIX[i] * k + extraFor(i))} · {money((MIX[i] * k + extraFor(i)) * prices[i], lang)}</span>
                  </span>
                  <label className="flex items-center gap-2 text-sm">
                    <span className="sr-only">{s}, {t.perJob}</span>
                    <span aria-hidden="true">$</span>
                    <input type="number" inputMode="numeric" min={0} max={9999} value={prices[i]} onChange={(e) => save({ prices: prices.map((p, j) => (j === i ? clampNum(e.target.value, 9999) : p)) })} className={`${field} w-24`} />
                  </label>
                </li>
              ))}
            </ul>
          </section>
          <div className="grid content-start gap-3">
            {[[t.kpi[3], money(revenue, lang)], [t.avg, money(Math.round(mixSum(prices) / MIX.reduce((s, n) => s + n, 0)), lang)]].map(([label, v]) => (
              <div key={label} className={`${panel} p-4`}>
                <p className={`text-sm ${muted}`}>{label} · {per}</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight">{v}</p>
              </div>
            ))}
          </div>
        </main>
      )}

      <footer className={`flex flex-wrap items-center gap-4 border-t border-white/[0.08] px-4 py-5 text-sm sm:px-7 ${muted}`}>
        <p className="mr-auto max-w-md">{t.demo}</p>
        <button type="button" onClick={() => { localStorage.removeItem(key); setDb(fresh(lang)); setPeriod(1); setExpForm({ name: "", amount: "" }); setExpErr(false); }} className="h-11 rounded-full border border-white/15 px-4 hover:border-white/40">{t.reset}</button>
      </footer>

      <dialog ref={dlg} aria-label={open ? t.crewNames[open.i] : undefined} onClose={() => setCrewOpen(null)} className="m-0 ml-auto h-dvh max-h-none w-full max-w-md border-l border-white/10 bg-[#141414] p-0 text-[#f2f2ee] backdrop:bg-black/60">
        {open && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="font-semibold">{t.crewCard} · {t.crewNames[open.i]}</h2>
              <button type="button" onClick={() => dlg.current?.close()} className={`h-10 px-2 text-sm ${muted}`}>{t.close}</button>
            </div>
            <div className="grid content-start gap-6 p-5">
              <dl className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((c) => (
                  <div key={c} className="rounded-2xl bg-[#1a1a1a] p-4">
                    <dt className={`text-xs ${muted}`}>{t.cols[c]} · {per}</dt>
                    <dd className="mt-1 text-2xl font-semibold">{c === 4 ? money(open.cells[4], lang) : c === 2 ? `${open.cells[2]}%` : open.cells[c]}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <p className={`text-sm ${muted}`}>{t.perDay}</p>
                <div className="mt-3 flex h-32 items-end gap-2">
                  {(() => {
                    // Останній день - сьогодні: та сама виручка, що в картці «сьогодні» і у звіті
                    const vals = t.days.map((_, day) => (day === 6 ? crewsFor(1)[open.i].cells[4] : Math.round(CREWS[open.i][3] * factor * wobble(open.i, day))));
                    const top = Math.max(1, ...vals);
                    return t.days.map((d, day) => (
                      <div key={d} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                        <span className="text-[10px]">${vals[day]}</span>
                        <span className="block w-full rounded-md bg-[#c8f560]" style={{ height: `${(vals[day] / top) * 80}%` }} />
                        <span className={`text-[10px] ${muted}`}>{d}</span>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
