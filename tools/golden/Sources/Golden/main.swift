import Foundation
import FIRECore

// MARK: - A tiny JSON writer that keeps every digit of a number

struct Raw { let json: String }

func json(_ value: Any?) -> String {
    switch value {
    case nil: return "null"
    case let raw as Raw: return raw.json
    case let flag as Bool: return flag ? "true" : "false"
    case let number as Int: return "\(number)"
    case let number as Double: return number.isFinite ? "\(number)" : "null"
    case let text as String:
        let data = try! JSONSerialization.data(withJSONObject: text, options: .fragmentsAllowed)
        return String(data: data, encoding: .utf8)!
    case let month as YearMonth: return "{\"year\":\(month.year),\"month\":\(month.month)}"
    case let list as [Any?]: return "[" + list.map(json).joined(separator: ",") + "]"
    case let object as [String: Any?]:
        return "{" + object.keys.sorted().map { json($0) + ":" + json(object[$0]!) }.joined(separator: ",") + "}"
    default: fatalError("cannot write \(String(describing: value))")
    }
}

func ym(_ year: Int, _ month: Int) -> YearMonth { YearMonth(year: year, month: month) }

// MARK: - Trial plans

func blank() -> Plan {
    var plan = Plan()
    plan.birth = ym(1980, 1)
    plan.stopWork = ym(2020, 1)
    plan.invested = 0
    plan.cash = 0
    plan.monthlySavings = 0
    plan.monthlySpending = 0
    plan.taxRate = 0
    plan.realReturn = 0
    plan.inflation = 0
    return plan
}

var cases: [(name: String, today: YearMonth, plan: Plan)] = []

cases.append(("example", ym(2026, 12), Plan()))

do {
    var plan = blank()
    plan.cash = 120_000
    plan.monthlySpending = 1_000
    cases.append(("cash only", ym(2026, 1), plan))
}
do {
    var plan = blank()
    plan.invested = 100_000
    plan.taxRate = 0.20
    plan.monthlySpending = 1_000
    plan.stopWork = ym(2027, 1)
    plan.phases = [MarketPhase(start: ym(2026, 1), end: ym(2026, 12), percent: 1.0, isTotal: true)]
    cases.append(("tax on gains only", ym(2026, 1), plan))
}
do {
    var plan = blank()
    plan.stopWork = ym(2040, 1)
    plan.invested = 1_000_000
    plan.realReturn = 0.04
    plan.phases = [
        MarketPhase(start: ym(2026, 1), end: ym(2027, 12), percent: -0.30, isTotal: true),
        MarketPhase(start: ym(2028, 1), end: ym(2028, 12), percent: 0, isTotal: false),
        MarketPhase(start: ym(2027, 6), end: ym(2030, 6), percent: 0.50, isTotal: false),   // overlaps
        MarketPhase(start: ym(2035, 6), end: ym(2034, 6), percent: 0.10, isTotal: false),   // wrong way round
        MarketPhase(start: ym(2031, 3), end: ym(2033, 8), percent: 0.07, isTotal: false),
        MarketPhase(start: ym(2020, 1), end: ym(2025, 6), percent: -0.5, isTotal: true),    // all in the past
        MarketPhase(start: ym(2100, 1), end: ym(2101, 1), percent: -2, isTotal: true),      // past the end, silly %
    ]
    cases.append(("market phases", ym(2026, 1), plan))
}
do {
    var plan = blank()
    plan.cash = 100_000
    plan.monthlySpending = 1_000
    plan.pensions = [Pension(name: "State", monthly: 1_500, start: ym(2027, 1))]
    plan.extras = [ExtraItem(name: "Car", amount: 10_000, isIncome: false, date: ym(2026, 6), repeatYears: 2)]
    plan.otherCapital = [CapitalItem(name: "Flat", amount: 50_000, available: ym(2026, 3))]
    plan.laterSpendingOn = true
    plan.laterSpendingFrom = ym(2028, 1)
    plan.laterSpending = 500
    cases.append(("pensions extras capital", ym(2026, 1), plan))
}
do {
    // A bit of everything, on odd dates.
    var plan = Plan()
    plan.birth = ym(1978, 7)
    plan.stopWork = ym(2031, 4)
    plan.endAge = 97
    plan.invested = 412_345.67
    plan.cash = 38_500
    plan.monthlySavings = 1_850
    plan.monthlySpending = 2_750
    plan.laterSpendingOn = true
    plan.laterSpendingFrom = ym(2055, 9)
    plan.laterSpending = 2_100
    plan.taxRate = 0.26
    plan.realReturn = 0.035
    plan.inflation = 0.027
    plan.volatility = 0.18
    plan.currency = "CHF"
    plan.phases = [
        MarketPhase(start: ym(2028, 2), end: ym(2029, 7), percent: -0.35, isTotal: true),
        MarketPhase(start: ym(2029, 8), end: ym(2034, 12), percent: 0.09, isTotal: false),
        MarketPhase(start: ym(2045, 1), end: ym(2054, 12), percent: 0.0, isTotal: true),
    ]
    plan.pensions = [
        Pension(name: "Old one", monthly: 300, start: ym(2020, 5)),          // already being paid
        Pension(name: "State", monthly: 1_400, start: ym(2045, 7)),
        Pension(name: "Nothing", monthly: 0, start: ym(2040, 1)),
    ]
    var roof = ExtraItem(name: "Roof", amount: 15_000, isIncome: false, date: ym(2030, 5), repeatYears: 15)
    roof.hasEnd = true
    roof.end = ym(2060, 5)
    plan.extras = [
        ExtraItem(name: "Car", amount: 22_000, isIncome: false, date: ym(2027, 3), repeatYears: 9),
        roof,
        ExtraItem(name: "Inheritance", amount: 80_000, isIncome: true, date: ym(2038, 11)),
        ExtraItem(name: "Old", amount: 5_000, isIncome: false, date: ym(2024, 2), repeatYears: 3),
        ExtraItem(name: "Rent", amount: 3_000, isIncome: true, date: ym(2026, 10), repeatYears: 1),
    ]
    plan.otherCapital = [
        CapitalItem(name: "Bond", amount: 25_000, available: ym(2025, 1)),   // already there
        CapitalItem(name: "Now", amount: 4_000, available: ym(2026, 10)),    // this very month
        CapitalItem(name: "Flat", amount: 180_000, available: ym(2049, 6)),
    ]
    cases.append(("everything", ym(2026, 10), plan))
}
do {
    // Money runs out, with heavy tax and falling markets.
    var plan = Plan()
    plan.birth = ym(1965, 3)
    plan.stopWork = ym(2027, 1)
    plan.invested = 300_000
    plan.cash = 5_000
    plan.monthlySavings = 500
    plan.monthlySpending = 3_000
    plan.taxRate = 0.43
    plan.realReturn = 0.06
    plan.inflation = 0.08
    plan.pensions = [Pension(name: "P", monthly: 900, start: ym(2032, 3))]
    cases.append(("runs out", ym(2026, 5), plan))
}
do {
    // Values nobody should type: the maths must still answer the same way.
    var plan = Plan()
    plan.birth = ym(1990, 6)
    plan.stopWork = ym(2030, 1)
    plan.invested = 50_000
    plan.cash = -100
    plan.monthlySavings = -50
    plan.monthlySpending = 4_000
    plan.taxRate = 1.5
    plan.realReturn = 0.25
    plan.inflation = -0.02
    plan.endAge = 60
    cases.append(("silly values", ym(2026, 12), plan))
}
do {
    var plan = Plan()
    plan.endAge = 30                     // younger than the person is today
    cases.append(("nothing to show", ym(2026, 12), plan))
}
do {
    var plan = Plan()
    plan.realReturn = -0.03
    plan.stopWork = ym(2020, 1)
    plan.endAge = 70
    cases.append(("stopped, markets falling", ym(2026, 12), plan))
}

func planJSON(_ plan: Plan) -> Raw { Raw(json: String(data: plan.encoded()!, encoding: .utf8)!) }

let simulations: [Any?] = cases.map { name, today, plan in
    let r = Simulator.run(plan, today: today)
    let problems = plan.phaseProblems
    let suggested = plan.suggestedPhase(today: today)
    let result: [String: Any?] = [
        "points": r.points.map { [$0.id, $0.date, $0.age, $0.cash, $0.invested] as [Any?] },
        "years": r.years.map { [$0.year, $0.age, $0.saved, $0.income, $0.spent, $0.taxes, $0.growth,
                                $0.shortfall, $0.cashEnd, $0.investedEnd] as [Any?] },
        "startAge": r.startAge, "endAge": r.endAge, "stopAge": r.stopAge,
        "capitalAtStop": r.capitalAtStop,
        "depletion": r.depletion.map { ["date": $0.date, "age": $0.age] as [String: Any?] },
        "totalTaxes": r.totalTaxes,
        "startCapital": r.startCapital, "finalCapital": r.finalCapital, "isEmpty": r.isEmpty,
        "phaseBands": r.phaseBands.map { ["id": $0.id.uuidString, "startAge": $0.startAge, "endAge": $0.endAge] as [String: Any?] },
        "events": r.events.map {
            ["id": $0.id, "kind": "\($0.kind)", "name": $0.name, "amount": $0.amount,
             "index": $0.index, "age": $0.age, "total": $0.total] as [String: Any?]
        },
    ]
    return [
        "name": name, "today": today, "plan": planJSON(plan), "result": result,
        "nominalReturn": plan.nominalReturn,
        "phases": plan.phases.map {
            ["id": $0.id.uuidString, "months": $0.months, "perYear": $0.perYear, "inTotal": $0.inTotal,
             "problem": problems[$0.id].map { "\($0)" }] as [String: Any?]
        },
        "suggestedPhase": ["start": suggested.start, "end": suggested.end,
                           "percent": suggested.percent, "isTotal": suggested.isTotal] as [String: Any?],
    ] as [String: Any?]
}

// MARK: - Stress test

func ending(_ c: MonteCarloResult.Case) -> [String: Any?] {
    ["finalCapital": c.finalCapital, "depletionAge": c.depletionAge]
}

func stress(_ name: String, runs: Int, seed: UInt64, change: (inout Plan) -> Void = { _ in }) -> Any? {
    let (_, today, base) = cases.first { $0.name == name }!
    var plan = base
    change(&plan)
    let r = MonteCarlo.run(plan, today: today, runs: runs, seed: seed)
    let result: [String: Any?] = [
        "runs": r.runs, "successRate": r.successRate, "startAge": r.startAge, "endAge": r.endAge,
        "unlucky": ending(r.unlucky), "typical": ending(r.typical), "lucky": ending(r.lucky),
        "bands": r.bands.map { [$0.id, $0.age, $0.p10, $0.p25, $0.p50, $0.p75, $0.p90] as [Any?] },
    ]
    return ["name": "\(name), seed \(seed), \(runs) runs", "today": today, "plan": planJSON(plan),
            "runs": runs, "seed": Raw(json: "\"\(seed)\""), "result": result] as [String: Any?]
}

let monteCarlo: [Any?] = [
    stress("example", runs: 1_000, seed: 1),
    stress("example", runs: 1_000, seed: 7),
    stress("example", runs: 50, seed: 1) { $0.volatility = 0 },
    stress("everything", runs: 1_000, seed: 12_345),
    stress("runs out", runs: 1_000, seed: 987_654_321_987),
    stress("everything", runs: 300, seed: UInt64.max - 5) { $0.volatility = 0.30 },
    stress("nothing to show", runs: 1_000, seed: 1),
]

// MARK: - Numbers and dates as each language writes them

let amounts: [Double] = [0, 0.4, 0.5, 1.5, 2.5, 950, 999.4, 999.5, 1_000, 1_234, 1_250, 1_350, 9_949, 9_950,
                         12_345, 650_400, 999_499, 999_500, 1_250_000, 1_234_567.4, 1_245_000, 1_255_000,
                         9_994_999, 9_995_000, 12_345_678, 999_499_999, 999_500_000, 1.23456e9, 1e12,
                         -0.4, -0.5, -1_234.5, -2_500_000]
let symbols = ["€", "$", "CHF", "kr"]
let fractions: [Double] = [0, 0.04, 0.045, 0.0455, -0.3, 0.000004, -0.000004, 0.0004, -0.0004, 0.125,
                           0.0125, 0.0025, 0.0035, 1, -0.99, 0.3333, 0.15]
let typed = ["€1,234,567", "1.234.567\u{00A0}€", "1500,5", "1500.5", "-30", "−30 %", "4,5 %", "", "abc",
             "1.2.3", "1,2,3", "5.", "5,", ",5", ".5", "CHF 1'000", "12 345,6"]

// Left out on purpose: pairs the world's standard tables do not know, like "it_US" (Italian
// picked on a Mac set to the United States). There the Mac writes Italian words with American
// number separators; a browser writes plain Italian. See CLAUDE.md.
let formats: [Any?] = ["en_US", "it_IT", "es_ES", "en_GB", "en_IT", "es_US", "es_MX", "it_CH", "en"].map { id in
    let locale = Locale(identifier: id)
    var money: [Any?] = []
    for value in amounts {
        money.append([value, Money.plain(value, locale: locale)] + symbols.flatMap {
            [Money.full(value, symbol: $0, locale: locale), Money.compact(value, symbol: $0, locale: locale)]
        } as [Any?])
    }
    return [
        "locale": id,
        "money": money,
        "percent": fractions.map { [$0, Money.percent($0, locale: locale), Money.percent($0, decimals: 0, locale: locale),
                                    Money.percentTidy($0, locale: locale)] as [Any?] },
        "parse": typed.map { [$0, Money.parse($0, locale: locale), Money.parsePercent($0, locale: locale)] as [Any?] },
        "months": (1...12).map { m in
            let month = ym(2031, m)
            return [month.name(.short, locale: locale), month.name(.long, locale: locale),
                    month.name(.short, locale: locale, startsLine: true),
                    month.name(.long, locale: locale, startsLine: true)] as [Any?]
        },
        "monthNames": YearMonth.monthNames(locale: locale),
    ] as [String: Any?]
}

print(json(["simulations": simulations, "monteCarlo": monteCarlo, "formats": formats] as [String: Any?]))
