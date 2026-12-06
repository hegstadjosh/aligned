import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/server/db/schema";
import type { GeneratedPackBundle } from "../src/lib/schemas/pack";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const s = line.trim();
    if (!s || s.startsWith("#") || !s.includes("=")) continue;
    const idx = s.indexOf("=");
    const k = s.slice(0, idx).trim();
    const v = s.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (!(k in process.env)) process.env[k] = v;
  }
}

loadEnv();

interface SeedPackDef {
  slug: string;
  sourceTitle: string;
  chunks: Array<{ pageNumber: number; heading: string; content: string }>;
  bundle: GeneratedPackBundle;
}

const FLAGSHIP_PACKS: SeedPackDef[] = [
  {
    slug: "micro-equilibrium-taxes",
    sourceTitle: "CORE Economics (CC-BY-NC-ND): Supply, Demand, Price-Taking Markets, and Tax Incidence",
    chunks: [
      {
        pageNumber: 1,
        heading: "1.1 Competitive Equilibrium and Willingness to Pay",
        content:
          "In a competitive market with many price-taking buyers and sellers, the demand curve traces buyers' marginal willingness to pay (WTP) in descending order: P_D(Q) = a - bQ. The supply curve traces sellers' marginal cost (MC) in ascending order: P_S(Q) = c + dQ. Market-clearing equilibrium occurs where quantity demanded equals quantity supplied, Q* = (a - c) / (b + d) and P* = a - bQ*. At (Q*, P*), every trade whose buyer WTP exceeds seller MC takes place, maximizing total surplus (Consumer Surplus + Producer Surplus).",
      },
      {
        pageNumber: 2,
        heading: "1.2 Per-Unit Excise Taxes and the Tax Wedge",
        content:
          "When a government imposes a specific excise tax of $t per unit sold, a wedge opens between the price buyers pay (P_B) and the net price sellers receive (P_S): P_B - P_S = t. Regardless of whether buyers or sellers are legally required to remit the tax to the treasury, equilibrium quantity falls to Q_t = (a - c - t) / (b + d). The statutory burden is irrelevant; economic incidence depends solely on relative elasticities.",
      },
      {
        pageNumber: 3,
        heading: "1.3 Incidence Split and Deadweight Loss",
        content:
          "For linear demand P = a - bQ and linear supply P = c + dQ, the buyer's price rises by ΔP_B = t * b / (b + d), while the seller's net price falls by ΔP_S = t * d / (b + d). The steeper (less elastic) side bears the larger share of the tax burden. Because Q_t < Q*, mutually beneficial trades between Q_t and Q* are lost, creating Deadweight Loss DWL = 0.5 * t * (Q* - Q_t) = t^2 / (2(b + d)). Crucially, DWL grows quadratically with the tax rate t: doubling a tax quadruples its deadweight loss.",
      },
      {
        pageNumber: 4,
        heading: "1.4 Binding Price Ceilings and Non-Price Rationing",
        content:
          "A price ceiling P_cap set below the competitive equilibrium P* is binding. At P_cap, quantity demanded Q_D(P_cap) exceeds quantity supplied Q_S(P_cap), generating a persistent shortage of Q_D - Q_S. Only Q_S units are traded. Some producer surplus transfers to buyers who obtain the good, but lost trades and misallocation (buyers with lower WTP obtaining the good via queues) generate substantial deadweight loss.",
      },
    ],
    bundle: {
      title: "Market Equilibrium, Tax Incidence & Deadweight Loss",
      subtitle:
        "Master competitive clearing, excise tax wedges, elasticity incidence splits, and binding price caps with live surplus geometry.",
      subject: "Microeconomics",
      difficulty: "Foundations",
      studyGuide: {
        overview:
          "Competitive markets coordinate decentralized buyers and sellers through price adjustment. This guide connects linear equilibrium algebra directly to geometric welfare areas (Consumer Surplus, Producer Surplus, Tax Revenue, and Deadweight Loss) so you can predict policy incidence before touching a single equation.",
        keyConcepts: [
          {
            key: "market-clearing",
            label: "Competitive Equilibrium",
            oneLine: "Quantity Q* where marginal willingness to pay equals marginal cost, maximizing total surplus.",
          },
          {
            key: "tax-incidence",
            label: "Economic Tax Incidence",
            oneLine: "The steeper (more inelastic) side of the market bears a larger fraction of any per-unit tax.",
          },
          {
            key: "deadweight-loss",
            label: "Quadratic Deadweight Loss",
            oneLine: "Lost mutual gains from trade equal 0.5 * t * ΔQ, scaling with the square of the tax rate.",
          },
          {
            key: "price-ceiling",
            label: "Binding Price Ceilings",
            oneLine: "A cap below P* restricts quantity to the short side (supply) and creates persistent shortages.",
          },
        ],
        sections: [
          {
            id: "clearing",
            heading: "Competitive Clearing and Total Surplus",
            bodyMarkdown:
              "When buyers and sellers act as price takers, inverse demand $P_D(Q) = a - bQ$ ranks marginal willingness to pay while inverse supply $P_S(Q) = c + dQ$ ranks marginal cost [cite:0]. Setting $P_D(Q^*) = P_S(Q^*)$ yields:\n\n$$Q^* = \\frac{a - c}{b + d}, \\qquad P^* = a - bQ^*$$\n\nConsumer Surplus is the triangle between the demand curve and $P^*$, while Producer Surplus is the triangle between $P^*$ and the supply curve. Together they equal total gains from trade.",
            takeaway: "Every unit up to Q* creates positive net value (WTP > MC); any unit beyond Q* destroys value (MC > WTP).",
            citationIndices: [0],
          },
          {
            id: "tax-wedge",
            heading: "Why Statutory Incidence Does Not Matter",
            bodyMarkdown:
              "Imposing an excise tax $t$ per unit inserts a vertical wedge $P_B - P_S = t$ between the buyer's gross price and the seller's net receipts [cite:1]. Solving $a - bQ_t - (c + dQ_t) = t$ gives:\n\n$$Q_t = \\frac{a - c - t}{b + d}, \\qquad \\Delta P_B = t\\cdot\\frac{b}{b+d}, \\qquad \\Delta P_S = -t\\cdot\\frac{d}{b+d}$$\n\nNotice that $b/(b+d)$ grows larger when demand is steeper (less elastic) relative to supply [cite:2]. Whether the check is mailed by the buyer or the seller leaves $(Q_t, P_B, P_S)$ completely unchanged.",
            takeaway: "Relative inelasticity, not legal assignment, determines who actually pays a tax.",
            citationIndices: [1, 2],
          },
          {
            id: "dwl-scaling",
            heading: "Deadweight Loss Scales Quadratically with Tax Size",
            bodyMarkdown:
              "Government collects revenue $R = t \\cdot Q_t$, which is a transfer rather than a social loss. The true efficiency loss is the triangle of unrealized trades between $Q_t$ and $Q^*$ [cite:2]:\n\n$$\\text{DWL} = \\frac{1}{2}\\,t\\,(Q^* - Q_t) = \\frac{t^2}{2(b+d)}$$\n\nBecause both the height ($t$) and base ($\\Delta Q = t/(b+d)$) double when you double $t$, **deadweight loss quadruples**. This is why broad-based low tax rates distort markets far less than narrow high tax rates.",
            takeaway: "Doubling an excise tax multiplies deadweight loss by 4x.",
            citationIndices: [2],
          },
          {
            id: "ceilings",
            heading: "Binding Price Ceilings and the Short-Side Rule",
            bodyMarkdown:
              "A legal price ceiling $P_{\\text{cap}} < P^*$ prevents price from rising to clear excess demand [cite:3]. Quantity traded is determined by the short side of the market, $Q = Q_S(P_{\\text{cap}})$, leaving a chronic shortage $Q_D(P_{\\text{cap}}) - Q_S(P_{\\text{cap}})$. Even without queues, lost trades shrink total surplus; with non-price rationing, misallocation increases DWL further.",
            takeaway: "Under any binding price control, traded quantity shrinks to the smaller of Q_D and Q_S.",
            citationIndices: [3],
          },
        ],
      },
      interactiveLab: {
        type: "supply_demand_equilibrium",
        title: "Market Equilibrium, Tax Wedge & Surplus Geometry",
        subtitle: "Drag the excise tax, demand/supply shifts, or enable a binding price ceiling to inspect live welfare changes.",
        xLabel: "Quantity (Q)",
        yLabel: "Price ($)",
        demandIntercept: 100,
        demandSlope: 1.5,
        supplyIntercept: 10,
        supplySlope: 1.0,
        initialTax: 15,
        initialDemandShift: 0,
        initialSupplyShift: 0,
        initialPriceCap: null,
        predictChallenge: {
          prompt:
            "In this baseline market ($P_D = 100 - 1.5Q$, $P_S = 10 + 1.0Q$), if you double the excise tax from $t = \\$10$ to $t = \\$20$, how does Deadweight Loss change?",
          options: [
            "It doubles (2x), rising proportionally with t",
            "It quadruples (4x), because both wedge height and lost quantity double",
            "It stays constant because tax revenue offsets the lost surplus",
            "It drops to zero if sellers remit the tax instead of buyers",
          ],
          correctIndex: 1,
          explanation:
            "Since $\\text{DWL} = \\frac{t^2}{2(b+d)}$, doubling $t$ from 10 to 20 increases DWL from $100/5 = \\$20$ to $400/5 = \\$80$ (exact 4x scaling). Verify this on the slider above!",
        },
        insightNotes: [
          "Here demand slope b = 1.5 exceeds supply slope d = 1.0, so buyers bear 1.5 / 2.5 = 60% of every dollar of excise tax.",
          "Enable the Price Ceiling Cap below $46 to watch the shortage and deadweight loss triangle emerge immediately.",
        ],
      },
      problemSet: {
        instructions:
          "Work each step in Lead-and-Reveal order: commit to the governing economic move before unlocking the algebra, then submit your synthesis for rubric feedback.",
        problems: [
          {
            id: "micro-p1",
            title: "Excise Tax Incidence on Ride-Share Trips",
            conceptKey: "tax-incidence",
            difficulty: "Core",
            scenarioMarkdown:
              "A city's ride-share market has inverse demand $P_D = 100 - 1.5Q$ and inverse supply $P_S = 10 + 1.0Q$ (in thousands of rides per day). The city enacts a $\\$15$ per-ride congestion tax legally collected from drivers [cite:1].",
            steps: [
              {
                stepNumber: 1,
                title: "Establish the Post-Tax Equilibrium Condition",
                leadPrompt:
                  "Which equation correctly captures the market equilibrium after the $15 per-ride tax is collected from drivers?",
                leadOptions: [
                  "Set $P_D(Q) = P_S(Q) + 15$ so the buyer price sits $15 above the seller's net price",
                  "Set $P_D(Q) = P_S(Q)$ and subtract $15 from consumer surplus afterward",
                  "Keep $Q$ fixed at $Q^*$ and raise $P_B$ by the full $15",
                  "Shift demand upward by $15 because drivers remit the tax",
                ],
                correctOptionIndex: 0,
                leadFeedback:
                  "Correct. The tax creates a vertical wedge $P_B - P_S = 15$, which is identical to solving $P_D(Q) = P_S(Q) + 15$.",
                revealedDerivation:
                  "Before the tax: $100 - 1.5Q^* = 10 + 1.0Q^* \\implies 2.5Q^* = 90 \\implies Q^* = 36,\\; P^* = \\$46$.\n\nWith the $15 tax wedge:\n\n$$100 - 1.5Q_t = (10 + 1.0Q_t) + 15 \\implies 2.5Q_t = 75 \\implies Q_t = 30$$",
              },
              {
                stepNumber: 2,
                title: "Compute Buyer and Seller Prices & Incidence Share",
                leadPrompt:
                  "At $Q_t = 30$, how should you calculate the exact split of the $15 tax burden between riders and drivers?",
                leadOptions: [
                  "Evaluate $P_B = P_D(30)$ and $P_S = P_S(30)$, then compare both against the pre-tax $P^* = \\$46$",
                  "Assign 100% of the $15 burden to drivers since they remit the tax",
                  "Split the $15 equally ($7.50 each) regardless of slopes",
                ],
                correctOptionIndex: 0,
                leadFeedback:
                  "Exact. Plugging $Q_t = 30$ into the original demand and supply curves gives gross buyer price and net seller receipts.",
                revealedDerivation:
                  "$$P_B = 100 - 1.5(30) = \\$55 \\quad (\\Delta P_B = +\\$9 = 60\\%)$$\n\n$$P_S = 10 + 1.0(30) = \\$40 \\quad (\\Delta P_S = -\\$6 = 40\\%)$$\n\nRiders pay 60% of the tax because demand is steeper ($b = 1.5$) than supply ($d = 1.0$).",
              },
              {
                stepNumber: 3,
                title: "Measure Efficiency Loss (DWL)",
                leadPrompt:
                  "Which formula gives the exact Deadweight Loss (in thousands of dollars per day) caused by the tax?",
                leadOptions: [
                  "$\\text{DWL} = \\frac{1}{2} \\times 15 \\times (36 - 30) = \\$45\\text{k}$",
                  "$\\text{DWL} = 15 \\times 30 = \\$450\\text{k}$",
                  "$\\text{DWL} = 15 \\times (36 - 30) = \\$90\\text{k}$",
                ],
                correctOptionIndex: 0,
                leadFeedback:
                  "Yes. $15 \\times 30 = \\$450\\text{k}$ is government tax revenue (a transfer); only the triangle $0.5 \\cdot t \\cdot \\Delta Q$ is deadweight loss.",
                revealedDerivation:
                  "$$\\text{Tax Revenue} = 15 \\times 30 = \\$450\\text{k}, \\qquad \\text{DWL} = \\frac{1}{2}(15)(36 - 30) = \\$45\\text{k}$$",
              },
            ],
            synthesisPrompt:
              "Suppose city council argues: 'Let's shift the legal obligation to pay the $15 tax from drivers onto riders so drivers keep more income.' Using your results above, explain quantitatively whether drivers will earn more and why.",
            modelAnswer:
              "Shifting the statutory obligation from drivers to riders will NOT increase driver income. In competitive equilibrium, only the wedge P_B - P_S = $15 matters. Quantity remains Q_t = 30k rides, riders still pay $55 total ($40 fare + $15 tax), and drivers still net $40 per ride (absorbing 40% of the burden). Economic incidence depends solely on relative slopes (b = 1.5 vs d = 1.0), not who mails the tax payment.",
            rubricCriteria: [
              { criterion: "States clearly that statutory shift leaves driver net price ($40) and quantity (30k) unchanged", points: 4 },
              { criterion: "Explains the economic wedge mechanism (P_B - P_S = $15)", points: 3 },
              { criterion: "Ties the 60% / 40% split to relative slopes / elasticities", points: 3 },
            ],
          },
          {
            id: "micro-p2",
            title: "Binding Rent Cap and Surplus Transfer",
            conceptKey: "price-ceiling",
            difficulty: "Applied",
            scenarioMarkdown:
              "Using the same market ($P_D = 100 - 1.5Q$, $P_S = 10 + 1.0Q$, $t = 0$), regulators impose a binding price ceiling at $P_{\\text{cap}} = \\$35$ [cite:3].",
            steps: [
              {
                stepNumber: 1,
                title: "Identify the Short Side of the Market",
                leadPrompt:
                  "At $P_{\\text{cap}} = \\$35$, how many units are actually traded?",
                leadOptions: [
                  "Quantity supplied $Q_S(35) = 25$, because sellers cannot be forced to supply above marginal cost",
                  "Quantity demanded $Q_D(35) = 43.3$, because buyers want more at lower prices",
                  "The midpoint between $Q_S$ and $Q_D$",
                ],
                correctOptionIndex: 0,
                leadFeedback:
                  "Right. Voluntary exchange is bounded by the short side: $Q = \\min(Q_S, Q_D) = 25$.",
                revealedDerivation:
                  "$$Q_S(35) = \\frac{35 - 10}{1.0} = 25, \\qquad Q_D(35) = \\frac{100 - 35}{1.5} = 43.33$$\n\nActual trades = $25$, leaving a shortage of $18.33$ thousand units.",
              },
              {
                stepNumber: 2,
                title: "Compute Minimum Deadweight Loss",
                leadPrompt:
                  "Assuming the 25 units go to the highest-WTP buyers, what is the marginal WTP at $Q = 25$ and the resulting minimum DWL?",
                leadOptions: [
                  "$P_D(25) = \\$62.50$, giving $\\text{DWL} = \\frac{1}{2}(62.50 - 35)(36 - 25) = \\$151.25\\text{k}$",
                  "$\\text{DWL} = 0$ because buyers get a lower price",
                  "$\\text{DWL} = (46 - 35) \\times 25 = \\$275\\text{k}$",
                ],
                correctOptionIndex: 0,
                leadFeedback:
                  "Correct. $(46 - 35) \\times 25$ is the surplus transferred from producers to lucky buyers, not deadweight loss.",
                revealedDerivation:
                  "At $Q = 25$, buyer WTP is $100 - 1.5(25) = \\$62.50$, while seller MC is $\\$35$.\n\n$$\\text{DWL}_{\\min} = \\frac{1}{2}(62.50 - 35)(36 - 25) = \\$151.25\\text{k}$$",
              },
            ],
            synthesisPrompt:
              "Why is $151.25k only a LOWER BOUND on the true deadweight loss of a binding price ceiling in real housing or ticket markets?",
            modelAnswer:
              "The $151.25k triangle assumes efficient rationing, meaning the 25 available units magically go to the 25 buyers with the highest willingness to pay. In reality, price ceilings force non-price rationing (waiting in queues, lotteries, personal connections). If a buyer with WTP = $40 gets a unit instead of a buyer with WTP = $85, an additional $45 of surplus is destroyed, and time wasted waiting in queues dissipates surplus further.",
            rubricCriteria: [
              { criterion: "Identifies the efficient-rationing assumption behind the $151.25k triangle", points: 4 },
              { criterion: "Explains misallocation to lower-WTP buyers under shortages", points: 3 },
              { criterion: "Notes real resource waste from non-price rationing (queues/search)", points: 3 },
            ],
          },
        ],
      },
      reviewItems: [
        {
          conceptKey: "market-clearing",
          conceptLabel: "Competitive Equilibrium",
          prompt: {
            kind: "flashcard",
            front: "In a linear competitive market $P_D = a - bQ$ and $P_S = c + dQ$, what is the closed-form equilibrium quantity $Q^*$?",
            back: "$Q^* = \\frac{a - c}{b + d}$, found by setting marginal willingness to pay equal to marginal cost.",
            hint: "Equate $a - bQ = c + dQ$ and isolate $Q$.",
            citationPage: 1,
          },
        },
        {
          conceptKey: "tax-incidence",
          conceptLabel: "Economic Tax Incidence",
          prompt: {
            kind: "mcq",
            question: "A city levies a $10/unit tax on coffee shops. Demand is relatively inelastic while supply is relatively elastic. Who bears the larger share of the tax burden?",
            options: [
              "Coffee buyers, through a higher retail price",
              "Coffee shops, because they remit the tax legally",
              "Exactly 50/50 regardless of elasticities",
              "Neither side if the market stays competitive",
            ],
            correctIndex: 0,
            explanation: "The less elastic (steeper) side has fewer substitutes and absorbs a larger fraction of the tax wedge.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "deadweight-loss",
          conceptLabel: "Quadratic Deadweight Loss",
          prompt: {
            kind: "cloze",
            promptWithBlank: "For linear demand and supply, tripling a per-unit excise tax multiplies deadweight loss by a factor of {{blank}}.",
            answer: "9",
            acceptableAliases: ["9x", "nine"],
            explanation: "Because DWL = t^2 / (2(b+d)), tripling t increases t^2 by 3^2 = 9.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "deadweight-loss",
          conceptLabel: "Quadratic Deadweight Loss",
          prompt: {
            kind: "mini_problem",
            prompt: "An excise tax of $t = \\$12$ reduces equilibrium quantity from $Q^* = 50$ to $Q_t = 42$. Compute both Government Tax Revenue and Deadweight Loss.",
            keyResult: "Tax Revenue = $504; DWL = $48",
            solutionSteps: "Tax Revenue = $t \\times Q_t = 12 \\times 42 = \\$504$.\n\nDeadweight Loss = $\\frac{1}{2} \\times t \\times (Q^* - Q_t) = 0.5 \\times 12 \\times 8 = \\$48$.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "price-ceiling",
          conceptLabel: "Binding Price Ceilings",
          prompt: {
            kind: "mcq",
            question: "When a price ceiling is set ABOVE the market-clearing equilibrium price $P^*$, what happens to traded quantity and deadweight loss?",
            options: [
              "No effect: the ceiling is non-binding and the market clears at (Q*, P*)",
              "A surplus emerges equal to Q_S - Q_D",
              "A shortage emerges equal to Q_D - Q_S",
              "Producer surplus drops to zero",
            ],
            correctIndex: 0,
            explanation: "A ceiling only constrains prices from rising above P_cap; if P* < P_cap, the market already sits legally below the cap.",
            citationPage: 4,
          },
        },
        {
          conceptKey: "tax-incidence",
          conceptLabel: "Economic Tax Incidence",
          prompt: {
            kind: "flashcard",
            front: "In linear markets $P_D = a - bQ$ and $P_S = c + dQ$, what fraction of a per-unit tax falls on buyers?",
            back: "$\\frac{b}{b + d}$. When demand is steeper ($b > d$), buyers bear more than 50% of the tax.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "price-ceiling",
          conceptLabel: "Binding Price Ceilings",
          prompt: {
            kind: "cloze",
            promptWithBlank: "Under a binding price ceiling, the actual quantity traded equals the {{blank}} side of the market (quantity supplied).",
            answer: "short",
            acceptableAliases: ["short side", "smaller"],
            explanation: "Voluntary exchange cannot exceed the smaller of quantity demanded and quantity supplied.",
            citationPage: 4,
          },
        },
        {
          conceptKey: "market-clearing",
          conceptLabel: "Competitive Equilibrium",
          prompt: {
            kind: "mini_problem",
            prompt: "If $P_D = 80 - 2Q$ and $P_S = 20 + Q$, find equilibrium $(Q^*, P^*)$ and Consumer Surplus.",
            keyResult: "Q* = 20, P* = $40, CS = $400",
            solutionSteps: "Set $80 - 2Q = 20 + Q \\implies 3Q = 60 \\implies Q^* = 20$.\n\n$P^* = 20 + 20 = \\$40$.\n\n$\\text{CS} = 0.5 \\times (80 - 40) \\times 20 = \\$400$.",
            citationPage: 1,
          },
        },
      ],
    },
  },
  {
    slug: "strategic-game-theory",
    sourceTitle: "Strategic Interaction: Normal-Form Games, Nash Equilibrium & Mixed Strategies",
    chunks: [
      {
        pageNumber: 1,
        heading: "2.1 Beyond Price-Taking: Strategic Interdependence",
        content:
          "Perfect competition assumes each firm is too small to affect rivals, while monopoly assumes no rivals exist. Real markets (duopoly pricing, platform standards, auctions, negotiations) sit in between: your optimal action depends directly on what your opponent chooses. A normal-form game specifies players, strategy sets, and payoffs u_i(s_i, s_-i).",
      },
      {
        pageNumber: 2,
        heading: "2.2 Dominant Strategies and Best Responses",
        content:
          "Strategy s_i is a best response to rival profile s_-i if u_i(s_i, s_-i) >= u_i(s'_i, s_-i) for all alternative strategies s'_i. A strategy is strictly dominant if it is the unique best response against every possible choice of the opponent. In the Prisoner's Dilemma, mutual defection is the unique dominant-strategy equilibrium even though mutual cooperation Pareto-dominates it.",
      },
      {
        pageNumber: 3,
        heading: "2.3 Nash Equilibrium and Mixed-Strategy Indifference",
        content:
          "A strategy profile (s_1*, s_2*) is a Nash Equilibrium when every player plays a best response to the others' strategies: no player has a unilateral incentive to deviate. When no pure-strategy equilibrium exists (or between multiple pure equilibria like Hawk-Dove / Chicken), players can randomize. In a mixed-strategy Nash equilibrium, each player chooses mixing probabilities that make the OPPONENT strictly indifferent between their pure strategies.",
      },
    ],
    bundle: {
      title: "Strategic Interaction, Nash Equilibrium & Mixed Strategies",
      subtitle:
        "Analyze duopoly pricing wars, best-response dynamics, payoff regime shifts, and mixed-strategy indifference.",
      subject: "Game Theory",
      difficulty: "Intermediate",
      studyGuide: {
        overview:
          "Game theory formalizes settings where your payoff depends on others' choices. Instead of optimizing against a fixed environment, you solve for mutually consistent best responses, revealing why individually rational choices can trap rivals in price wars and how commitment shifts equilibria.",
        keyConcepts: [
          {
            key: "best-response",
            label: "Best Response & Dominance",
            oneLine: "A player's optimal reply holding rival choices fixed; a dominant strategy wins against every rival action.",
          },
          {
            key: "pure-nash",
            label: "Pure-Strategy Nash Equilibrium",
            oneLine: "A cell where both players' payoffs are underlined (mutual best responses) with zero unilateral gain from deviating.",
          },
          {
            key: "mixed-indifference",
            label: "Mixed-Strategy Indifference",
            oneLine: "You mix with probabilities that make your opponent indifferent, not to maximize your own payoff directly.",
          },
        ],
        sections: [
          {
            id: "br-and-nash",
            heading: "Finding Nash Equilibria via Mutual Best Responses",
            bodyMarkdown:
              "In any finite $2\\times 2$ game, underline Row's highest payoff in each column and Column's highest payoff in each row [cite:1]. Any cell with **both** payoffs underlined is a pure-strategy Nash Equilibrium [cite:2]:\n\n$$u_i(s_i^*, s_{-i}^*) \\ge u_i(s_i, s_{-i}^*) \\quad \\forall\\, s_i \\in S_i$$\n\nNotice that Nash Equilibrium guarantees stability against unilateral deviation, NOT collective optimality. In a pricing war, both firms undercutting can be the unique Nash equilibrium even when both earn lower profit.",
            takeaway: "Mutual best response equals strategic stability, not efficiency.",
            citationIndices: [1, 2],
          },
          {
            id: "mixed-principle",
            heading: "The Counterintuitive Logic of Mixed Equilibria",
            bodyMarkdown:
              "Why would a player randomize if they could pick their favorite action? Only if every action in their mixing support yields the **exact same expected payoff** [cite:2]. Therefore, to find Row's equilibrium mixing probability $p$, you equate **Column's** expected payoffs across Column's pure strategies:\n\n$$\\mathbb{E}[u_C(s_{C,1}) \\mid p] = \\mathbb{E}[u_C(s_{C,2}) \\mid p]$$\n\nA crucial comparative-statics surprise: changing Row's own payoffs changes **Column's** mixing probability $q^*$, not Row's own probability $p^*$!",
            takeaway: "Your mixing probability is pinned down by your opponent's payoffs, not your own.",
            citationIndices: [2],
          },
        ],
      },
      interactiveLab: {
        type: "payoff_matrix",
        title: "Duopoly Pricing War: Prisoner's Dilemma to Stag Hunt",
        subtitle:
          "Adjust the Temptation Gain from undercutting your rival and watch the game cross a threshold from cooperative coordination into a trapped price war.",
        rowPlayer: "Firm A",
        colPlayer: "Firm B",
        rowStrategies: ["Hold Price", "Undercut"],
        colStrategies: ["Hold Price", "Undercut"],
        basePayoffs: [
          [
            [8, 8],
            [2, 10],
          ],
          [
            [10, 2],
            [4, 4],
          ],
        ],
        slider: {
          label: "Undercut Temptation Payoff (when rival holds)",
          unit: "M",
          min: 5,
          max: 14,
          step: 1,
          initial: 10,
          target: "temptation_both",
        },
        predictChallenge: {
          prompt:
            "When the payoff from unilaterally undercutting falls below $8M (say to $6M, due to brand loyalty or a most-favored-customer clause), what happens to the Nash Equilibria?",
          options: [
            "(Undercut, Undercut) remains the unique Nash equilibrium",
            "Both (Hold Price, Hold Price) and (Undercut, Undercut) become Pure Nash Equilibria (a Stag Hunt coordination game)",
            "Only (Hold Price, Hold Price) survives as a Nash equilibrium",
            "No pure Nash equilibrium exists",
          ],
          correctIndex: 1,
          explanation:
            "At temptation = 6 < 8, holding price is a best response when your rival holds (8 > 6), while undercutting remains a best response when your rival undercuts (4 > 2). Both diagonal cells become pure Nash equilibria alongside an interior mixed equilibrium!",
        },
        insightNotes: [
          "Try dragging Temptation from 10M down to 6M to witness the exact phase transition from Prisoner's Dilemma to Stag Hunt.",
        ],
      },
      problemSet: {
        instructions:
          "Commit to each strategic step before revealing the formal equilibrium derivation.",
        problems: [
          {
            id: "gt-p1",
            title: "Mixed-Strategy Indifference in a Coordination Game",
            conceptKey: "mixed-indifference",
            difficulty: "Intermediate" as unknown as "Applied",
            scenarioMarkdown:
              "Suppose brand loyalty lowers the undercut temptation payoff from $10M to $6M, so the symmetric duopoly matrix is: (Hold, Hold) = (8, 8), (Hold, Undercut) = (2, 6), (Undercut, Hold) = (6, 2), and (Undercut, Undercut) = (4, 4) [cite:2].",
            steps: [
              {
                stepNumber: 1,
                title: "Identify Which Player's Payoffs Pin Down p*",
                leadPrompt:
                  "To compute Firm A's mixed-strategy probability $p^*$ of playing Hold Price, whose expected payoffs must you set equal?",
                leadOptions: [
                  "Firm B's expected payoff from Hold Price vs. Firm B's expected payoff from Undercut",
                  "Firm A's expected payoff from Hold Price vs. Firm A's expected payoff from Undercut",
                  "The sum of Firm A and Firm B's total profits",
                ],
                correctOptionIndex: 0,
                leadFeedback:
                  "Correct. Firm B will only randomize if Firm A's mixing probability $p^*$ makes Firm B indifferent.",
                revealedDerivation:
                  "Firm B's expected payoff from **Hold Price**: $8p + 2(1 - p) = 2 + 6p$.\n\nFirm B's expected payoff from **Undercut**: $6p + 4(1 - p) = 4 + 2p$.",
              },
              {
                stepNumber: 2,
                title: "Solve for the Equilibrium Mixing Probability",
                leadPrompt: "Equating Firm B's two expected payoffs yields what value for $p^*$?",
                leadOptions: ["$p^* = 0.50$", "$p^* = 0.25$", "$p^* = 0.75$"],
                correctOptionIndex: 0,
                leadFeedback: "Yes: $2 + 6p = 4 + 2p \\implies 4p = 2 \\implies p^* = 0.50$.",
                revealedDerivation:
                  "$$2 + 6p^* = 4 + 2p^* \\implies 4p^* = 2 \\implies p^* = 0.50$$\n\nBy symmetry, $q^* = 0.50$, and each firm earns expected payoff $2 + 6(0.5) = \\$5\\text{M}$.",
              },
            ],
            synthesisPrompt:
              "Explain the strategic intuition behind the comparative-statics paradox: if Firm A's payoff from (Hold, Hold) rises from $8M to $12M while Firm B's payoffs stay fixed, why does Firm A's equilibrium mixing probability p* NOT increase?",
            modelAnswer:
              "In a mixed-strategy Nash equilibrium, Firm A's mixing probability p* is determined exclusively by the condition that makes Firm B indifferent between Hold and Undercut. Because Firm B's payoffs did not change, p* stays at 0.50. Instead, Firm B's probability q* of playing Hold must DROP so that Firm A remains willing to mix despite Hold becoming more attractive.",
            rubricCriteria: [
              { criterion: "Explains that p* is pinned down by Firm B's indifference condition", points: 4 },
              { criterion: "States correctly that p* remains unchanged at 0.50", points: 3 },
              { criterion: "Identifies that Firm B's mixing probability q* adjusts downward to keep Firm A indifferent", points: 3 },
            ],
          },
        ],
      },
      reviewItems: [
        {
          conceptKey: "pure-nash",
          conceptLabel: "Pure-Strategy Nash Equilibrium",
          prompt: {
            kind: "flashcard",
            front: "What is the exact formal definition of a Nash Equilibrium?",
            back: "A strategy profile $(s_1^*, \\dots, s_n^*)$ where every player's strategy is a best response to the others: no player can strictly increase their payoff by deviating unilaterally.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "best-response",
          conceptLabel: "Best Response & Dominance",
          prompt: {
            kind: "mcq",
            question: "True or false: every Nash Equilibrium must be composed of strictly dominant strategies.",
            options: [
              "False: a Nash Equilibrium only requires mutual best responses, not dominance against all off-equilibrium play",
              "True: a strategy cannot be part of a Nash Equilibrium unless it strictly dominates all alternatives",
            ],
            correctIndex: 0,
            explanation: "In coordination games like Stag Hunt, neither strategy is dominant, yet two pure Nash equilibria exist.",
            citationPage: 2,
          },
        },
        {
          conceptKey: "mixed-indifference",
          conceptLabel: "Mixed-Strategy Indifference",
          prompt: {
            kind: "cloze",
            promptWithBlank: "In a mixed-strategy Nash Equilibrium, Player 1 chooses probabilities that make Player 2 strictly {{blank}} across all strategies in Player 2's support.",
            answer: "indifferent",
            acceptableAliases: ["equal"],
            explanation: "If Player 2 strictly preferred one pure strategy over another, they would never randomize between them.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "mixed-indifference",
          conceptLabel: "Mixed-Strategy Indifference",
          prompt: {
            kind: "mini_problem",
            prompt: "In Matching Pennies, Row gets +1 if coins match and -1 if they differ; Col gets the opposite. Verify why $p^* = q^* = 0.5$ is the unique Nash Equilibrium.",
            keyResult: "p* = 0.5, q* = 0.5, E[u] = 0",
            solutionSteps: "Col's payoff from Heads is $-p + (1-p) = 1 - 2p$, and from Tails is $p - (1-p) = 2p - 1$. Setting $1 - 2p = 2p - 1 \\implies p^* = 0.5$.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "best-response",
          conceptLabel: "Best Response & Dominance",
          prompt: {
            kind: "flashcard",
            front: "Why does the Prisoner's Dilemma result in a Pareto-inefficient outcome?",
            back: "Because defection is strictly dominant for each player individually, even though mutual cooperation gives both players strictly higher payoffs than mutual defection.",
            citationPage: 2,
          },
        },
        {
          conceptKey: "pure-nash",
          conceptLabel: "Pure-Strategy Nash Equilibrium",
          prompt: {
            kind: "mcq",
            question: "In the duopoly matrix where (Hold, Hold)=(8,8), (Hold, Cut)=(2,10), (Cut, Hold)=(10,2), (Cut, Cut)=(4,4), what happens if Firm A alone commits never to cut?",
            options: [
              "Firm B best-responds by cutting, earning 10 while Firm A falls to 2",
              "Firm B also holds price to earn 8",
              "The outcome becomes (Cut, Cut)",
            ],
            correctIndex: 0,
            explanation: "Against Hold, Firm B gets 10 from Cut vs 8 from Hold, so unilateral non-contingent commitment is exploited.",
            citationPage: 2,
          },
        },
      ],
    },
  },
  {
    slug: "optimization-ml-landscapes",
    sourceTitle: "Convex Optimization & Gradient Descent Foundations",
    chunks: [
      {
        pageNumber: 1,
        heading: "3.1 First-Order Optimality and Convex Bowls",
        content:
          "For a differentiable loss function L(w), the derivative L'(w) gives the local slope and steepest ascent direction. A point w* is stationary when L'(w*) = 0. When L is strictly convex (L''(w) > 0 everywhere), any stationary point is guaranteed to be the unique global minimum.",
      },
      {
        pageNumber: 2,
        heading: "3.2 Gradient Descent Update and Step-Size Stability",
        content:
          "Gradient descent updates parameters iteratively via w_{t+1} = w_t - eta * L'(w_t), where eta > 0 is the learning rate. For a quadratic bowl L(w) = a(w - w*)^2 + c with curvature L''(w) = 2a, the error shrinks by factor (1 - 2*a*eta) per step. Convergence requires 0 < eta < 1/a; if eta > 1/a, iterates overshoot and diverge explosively.",
      },
    ],
    bundle: {
      title: "Convex Optimization, Gradients & Learning-Rate Stability",
      subtitle:
        "Visualize curvature, tangent slopes, and gradient descent stability bounds on parametric loss landscapes.",
      subject: "Machine Learning & Math",
      difficulty: "Intermediate",
      studyGuide: {
        overview:
          "Understanding why gradient descent converges smoothly or explodes comes down to one interaction: the product of learning rate $\\eta$ and local curvature $L''(w)$. Use the live loss explorer to take gradient steps and feel curvature directly.",
        keyConcepts: [
          {
            key: "convexity",
            label: "Strict Convexity & Global Minima",
            oneLine: "Positive second derivative L''(w) > 0 guarantees every stationary point is the unique global minimum.",
          },
          {
            key: "step-stability",
            label: "Learning-Rate Stability Bound",
            oneLine: "On L(w) = a(w - b)^2, gradient descent converges iff 0 < eta < 1/a; higher curvature demands smaller steps.",
          },
        ],
        sections: [
          {
            id: "grad-stability",
            heading: "Curvature Controls the Maximum Safe Learning Rate",
            bodyMarkdown:
              "Consider the quadratic objective $L(w) = a(w - b)^2 + 0.35$, whose gradient is $L'(w) = 2a(w - b)$ and curvature is $L''(w) = 2a$ [cite:1]. Plugging into $w_{t+1} = w_t - \\eta L'(w_t)$ gives:\n\n$$w_{t+1} - b = (1 - 2a\\eta)(w_t - b)$$\n\nWhenever $|1 - 2a\\eta| < 1$ (equivalently $0 < \\eta < 1/a$), the error decays geometrically to zero. At $\\eta = 1/(2a)$, gradient descent lands on $b$ in a single exact Newton step!",
            takeaway: "High curvature (large a) shrinks the stable learning-rate ceiling 1/a.",
            citationIndices: [0, 1],
          },
        ],
      },
      interactiveLab: {
        type: "function_explorer",
        title: "Quadratic Loss Landscape & Gradient Descent Stepper",
        subtitle:
          "Drag curvature (a), target minimum (b), and probe weight (w), or click Step Gradient to watch tangent-driven convergence.",
        preset: "quadratic_loss",
        xLabel: "Parameter Weight (w)",
        yLabel: "Loss L(w)",
        formulaLatex: "L(w) = a(w - b)^2 + 0.35",
        derivativeLatex: "L'(w) = 2a(w - b)",
        xMin: -4,
        xMax: 6,
        initialA: 0.75,
        initialB: 1.5,
        initialProbeX: -2.0,
        aLabel: "Curvature (a)",
        bLabel: "True Optimum (b)",
        aMin: 0.2,
        aMax: 2.5,
        bMin: -2.0,
        bMax: 4.0,
        predictChallenge: {
          prompt:
            "For $L(w) = a(w - b)^2 + 0.35$ with curvature $a = 2.0$, what is the LARGEST learning rate $\\eta$ before gradient descent diverges?",
          options: [
            "$\\eta = 0.50$ (since $1/a = 1/2$)",
            "$\\eta = 2.00$",
            "$\\eta = 4.00$",
            "Any positive learning rate converges on a convex function",
          ],
          correctIndex: 0,
          explanation:
            "The contraction factor is $1 - 2a\\eta = 1 - 4\\eta$. Convergence requires $|1 - 4\\eta| < 1 \\iff 0 < \\eta < 0.5$. Even on a perfectly convex bowl, too large a step oscillates and diverges!",
        },
        insightNotes: [
          "Click 'Step Gradient' repeatedly while raising curvature a from 0.75 to 2.5 to see oscillation appear near the stability edge.",
        ],
      },
      problemSet: {
        instructions: "Predict each convergence step before revealing the formal error recurrence.",
        problems: [
          {
            id: "ml-p1",
            title: "Exact Step-Size Contraction on a Quadratic Bowl",
            conceptKey: "step-stability",
            difficulty: "Core",
            scenarioMarkdown:
              "Let $L(w) = 2(w - 3)^2 + 1$. We initialize at $w_0 = 5$ and run gradient descent $w_{t+1} = w_t - \\eta L'(w_t)$ [cite:1].",
            steps: [
              {
                stepNumber: 1,
                title: "Derive the Error Contraction Factor",
                leadPrompt: "What is the error $e_{t+1} = w_{t+1} - 3$ as a multiple of $e_t = w_t - 3$?",
                leadOptions: [
                  "$e_{t+1} = (1 - 4\\eta) e_t$",
                  "$e_{t+1} = (1 - 2\\eta) e_t$",
                  "$e_{t+1} = (1 + 4\\eta) e_t$",
                ],
                correctOptionIndex: 0,
                leadFeedback: "Exact. Since $L'(w) = 4(w - 3) = 4e_t$, subtracting $\\eta L'(w)$ multiplies error by $(1 - 4\\eta)$.",
                revealedDerivation:
                  "$$w_{t+1} - 3 = (w_t - 3) - \\eta\\cdot 4(w_t - 3) = (1 - 4\\eta)(w_t - 3)$$",
              },
              {
                stepNumber: 2,
                title: "Identify Exact One-Step Convergence",
                leadPrompt: "Which learning rate $\\eta$ jumps directly to $w_1 = 3$ in a single iteration?",
                leadOptions: ["$\\eta = 0.25$", "$\\eta = 0.50$", "$\\eta = 1.00$"],
                correctOptionIndex: 0,
                leadFeedback: "Yes! At $\\eta = 0.25$, $(1 - 4(0.25)) = 0$, which equals the inverse Hessian $1 / L''(w)$.",
                revealedDerivation:
                  "$$1 - 4\\eta = 0 \\implies \\eta = \\frac{1}{4} = \\frac{1}{L''(w)}$$",
              },
            ],
            synthesisPrompt:
              "Why does ill-conditioning (having one steep direction with large curvature and one flat direction with small curvature) slow down standard gradient descent in higher dimensions?",
            modelAnswer:
              "A single global learning rate must stay below 2 / L_max to avoid diverging along the steepest curvature direction. That small learning rate then makes agonizingly slow progress along the flat direction where curvature L_min is tiny, governed by the condition number kappa = L_max / L_min.",
            rubricCriteria: [
              { criterion: "Explains that the steepest direction caps the safe global learning rate", points: 4 },
              { criterion: "Explains resulting slow convergence along the flattest direction", points: 3 },
              { criterion: "Connects convergence speed to the condition number L_max / L_min", points: 3 },
            ],
          },
        ],
      },
      reviewItems: [
        {
          conceptKey: "convexity",
          conceptLabel: "Strict Convexity & Global Minima",
          prompt: {
            kind: "flashcard",
            front: "Why is strict convexity ($L''(w) > 0$) so valuable in optimization?",
            back: "It guarantees that any stationary point ($L'(w^*) = 0$) is the unique global minimum, eliminating local-minimum traps.",
            citationPage: 1,
          },
        },
        {
          conceptKey: "step-stability",
          conceptLabel: "Learning-Rate Stability Bound",
          prompt: {
            kind: "mcq",
            question: "For $L(w) = a(w - b)^2$, what happens when $\\eta = \\frac{1}{2a}$?",
            options: [
              "Gradient descent reaches the exact optimum $b$ in 1 step",
              "Gradient descent oscillates forever with constant amplitude",
              "Gradient descent diverges to infinity",
            ],
            correctIndex: 0,
            explanation: "With $\\eta = 1/(2a)$, the error multiplier $1 - 2a\\eta = 0$, matching an exact Newton step.",
            citationPage: 2,
          },
        },
        {
          conceptKey: "step-stability",
          conceptLabel: "Learning-Rate Stability Bound",
          prompt: {
            kind: "cloze",
            promptWithBlank: "If $1 - 2a\\eta < -1$ (i.e. $\\eta > 1/a$), gradient descent will overshoot and {{blank}}.",
            answer: "diverge",
            acceptableAliases: ["explode", "blow up"],
            explanation: "When $|1 - 2a\\eta| > 1$, the distance to the optimum grows exponentially on every step.",
            citationPage: 2,
          },
        },
        {
          conceptKey: "convexity",
          conceptLabel: "Strict Convexity & Global Minima",
          prompt: {
            kind: "mini_problem",
            prompt: "Find the stationary point and verify convexity for $L(w) = 3w^2 - 12w + 7$.",
            keyResult: "w* = 2, L''(w) = 6 > 0 (global minimum)",
            solutionSteps: "$L'(w) = 6w - 12 = 0 \\implies w^* = 2$. Second derivative $L''(w) = 6 > 0$, confirming a unique global minimum at $L(2) = -5$.",
            citationPage: 1,
          },
        },
        {
          conceptKey: "step-stability",
          conceptLabel: "Learning-Rate Stability Bound",
          prompt: {
            kind: "flashcard",
            front: "In $w_{t+1} = w_t - \\eta L'(w_t)$, why is there a MINUS sign?",
            back: "Because the gradient $L'(w_t)$ points in the direction of steepest ASCENT; subtracting it moves downhill to minimize loss.",
            citationPage: 2,
          },
        },
        {
          conceptKey: "convexity",
          conceptLabel: "Strict Convexity & Global Minima",
          prompt: {
            kind: "mcq",
            question: "At $w = -1$ on $L(w) = (w - 2)^2$, what is the sign of the slope $L'(-1)$ and which way does gradient descent move $w$?",
            options: [
              "Slope is negative (-6), so subtracting $\\eta L'$ moves $w$ to the RIGHT (toward +2)",
              "Slope is positive (+6), so $w$ moves to the LEFT",
              "Slope is zero",
            ],
            correctIndex: 0,
            explanation: "$L'(-1) = 2(-1 - 2) = -6 < 0$, so $-\\eta(-6) = +6\\eta > 0$ moves $w$ rightward toward the minimum at 2.",
            citationPage: 2,
          },
        },
      ],
    },
  },
];

// Normalize difficulty enum on problem 2 cleanly
FLAGSHIP_PACKS[1]!.bundle.problemSet.problems[0]!.difficulty = "Applied";

async function seed() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  const sql = postgres(url, { ssl: url.includes("localhost") ? false : "require", max: 1 });
  const db = drizzle(sql, { schema });

  try {
    for (const def of FLAGSHIP_PACKS) {
      const [existing] = await db
        .select({ id: schema.packs.id, sourceId: schema.packs.sourceId })
        .from(schema.packs)
        .where(eq(schema.packs.slug, def.slug))
        .limit(1);

      if (existing) {
        await db.delete(schema.packs).where(eq(schema.packs.id, existing.id));
        if (existing.sourceId) {
          await db.delete(schema.sources).where(eq(schema.sources.id, existing.sourceId));
        }
      }

      const rawText = def.chunks.map((c) => `${c.heading}\n${c.content}`).join("\n\n");
      const [source] = await db
        .insert(schema.sources)
        .values({
          userId: null,
          title: def.sourceTitle,
          kind: "seed",
          rawText,
          pageCount: def.chunks.length,
          fileHash: createHash("sha256").update(rawText).digest("hex"),
        })
        .returning();

      if (!source) throw new Error(`Could not seed source for ${def.slug}`);

      const insertedChunks = await db
        .insert(schema.sourceChunks)
        .values(
          def.chunks.map((c, idx) => ({
            sourceId: source.id,
            pageNumber: c.pageNumber,
            chunkIndex: idx,
            heading: c.heading,
            content: c.content,
            embedding: null,
          })),
        )
        .returning();

      const [pack] = await db
        .insert(schema.packs)
        .values({
          userId: null,
          sourceId: source.id,
          slug: def.slug,
          title: def.bundle.title,
          subtitle: def.bundle.subtitle,
          subject: def.bundle.subject,
          difficulty: def.bundle.difficulty,
          isPublic: true,
          isFlagship: true,
          status: "ready",
          progressStep: "Ready",
          progressPct: 100,
          summaryJson: {
            conceptCount: def.bundle.studyGuide.keyConcepts.length,
            problemCount: def.bundle.problemSet.problems.length,
            reviewCount: def.bundle.reviewItems.length,
            labType: def.bundle.interactiveLab.type,
          },
        })
        .returning();

      if (!pack) throw new Error(`Could not seed pack ${def.slug}`);

      const chunkIds = insertedChunks.map((c) => c.id);

      await db.insert(schema.artifacts).values([
        {
          packId: pack.id,
          kind: "study_guide",
          title: "Cited Study Guide",
          orderIndex: 0,
          contentJson: def.bundle.studyGuide,
          sourceChunkIds: chunkIds,
        },
        {
          packId: pack.id,
          kind: "interactive_lab",
          title: def.bundle.interactiveLab.title,
          orderIndex: 1,
          contentJson: def.bundle.interactiveLab,
          sourceChunkIds: chunkIds,
        },
        {
          packId: pack.id,
          kind: "problem_set",
          title: "Worked Problem Set (Lead-and-Reveal)",
          orderIndex: 2,
          contentJson: def.bundle.problemSet,
          sourceChunkIds: chunkIds,
        },
      ]);

      await db.insert(schema.reviewItems).values(
        def.bundle.reviewItems.map((item, idx) => ({
          packId: pack.id,
          conceptKey: item.conceptKey,
          conceptLabel: item.conceptLabel,
          kind: item.prompt.kind,
          promptJson: item.prompt,
          orderIndex: idx,
        })),
      );

      console.log(
        `Seeded flagship pack: ${def.slug} (${insertedChunks.length} chunks, ${def.bundle.problemSet.problems.length} problems, ${def.bundle.reviewItems.length} FSRS items)`,
      );
    }
  } finally {
    await sql.end();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
