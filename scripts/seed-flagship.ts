import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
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
    slug: "ottoman-modernity-colonialism",
    sourceTitle:
      "Primary & Secondary Readings: 19th-Century Ottoman Transformation, Al-Jabarti's 1798 Chronicle, and Iqbal's Shikwa (1912)",
    chunks: [
      {
        pageNumber: 1,
        heading: "1.1 Provincial Autonomy vs. Simple Decline (18th-Century Ottoman Order)",
        content:
          "Rather than speaking of simple imperial collapse in the eighteenth century, historians emphasize an adjustment of Ottoman governance. Central ministries in Istanbul retained tax-farming legitimacy and religious authority, while provincial notables (ayan), urban merchants, and scholars (ulama) negotiated power locally. Across political frontiers, shared madrasa curricula, Sufi networks, and pilgrimage routes preserved a deep cultural unity.",
      },
      {
        pageNumber: 2,
        heading: "1.2 1798: Napoleon's Cairo Proclamation and Al-Jabarti's Eyewitness Critique",
        content:
          "When Napoleon Bonaparte's French expedition landed at Alexandria in July 1798, Egyptian chronicler Abd al-Rahman al-Jabarti described the army advancing at daybreak like a swarm of locusts against poorly maintained fortifications. Napoleon issued an Arabic proclamation claiming friendship with Islam and liberation from Mamluk rule. Al-Jabarti dismantled the proclamation line by line, exposing grammatical errors and arguing that revolutionary French equality contradicted divine order, calling the invaders materialists who rejected prophethood while using religious language as an instrument of conquest.",
      },
      {
        pageNumber: 3,
        heading: "1.3 Tanzimat Reforms and Economic Integration (1839 to 1876)",
        content:
          "Confronted by European industrial and military asymmetry after the loss of Crimea and the French occupation of Algeria in 1830, Ottoman statesmen launched the Tanzimat reforms (1839 to 1876). They centralized taxation, built modern ministries and secular courts, and introduced European commercial codes. Simultaneously, free-trade treaties drew Middle Eastern provinces into a global division of labor as exporters of raw cotton and grain and importers of European manufactured textiles, weakening local guild production and sidelining the traditional ulama.",
      },
      {
        pageNumber: 4,
        heading: "1.4 Muhammad Iqbal's Complaint and Answer (1912)",
        content:
          "A century after 1798, South Asian poet-philosopher Muhammad Iqbal staged a dramatic reckoning in two paired Urdu poems: Shikwa (The Complaint) and Jawab-i-Shikwa (The Answer). In the Complaint, Muslims ask God why a community that once toppled empires and carried monotheism across continents now endures humiliation. In the Answer, the divine voice turns the indictment back on the believers: stagnation came not from external superiority alone, but from sectarianism, imitation without conviction, and abandoning active moral discipline. Revival, Iqbal insisted, could come only from internal spiritual renewal rather than blind Westernization.",
      },
    ],
    bundle: {
      title: "Empire, Reform & Rupture: The 19th-Century Middle East",
      subtitle:
        "Compare structural history, eyewitness chronicles, and political poetry to trace how European power reshaped Ottoman institutions and identity.",
      subject: "History & Humanities",
      difficulty: "Intermediate",
      studyGuide: {
        overview:
          "This reading unit traces a century-long hinge in modern Middle Eastern history across three distinct genres: structural history, an eyewitness chronicle of Napoleon's 1798 invasion of Egypt, and Muhammad Iqbal's 1912 philosophical poetry. Taken together, they ask one enduring question: was the nineteenth-century crisis caused primarily by external European domination, or by internal institutional and spiritual rupture?",
        readingTriage: [
          {
            section: "18th-Century Adjustment vs. Decline",
            focus: "Why historians replace the 'decline' myth with provincial negotiation and shared cultural networks.",
            estMinutes: 8,
          },
          {
            section: "Al-Jabarti on Napoleon's 1798 Proclamation",
            focus: "The hinge moment: eyewitness shock plus philological and theological takedown of Enlightenment propaganda.",
            estMinutes: 10,
          },
          {
            section: "Tanzimat Reforms & Raw-Material Trade",
            focus: "How top-down state centralization and European free trade displaced guilds and traditional courts.",
            estMinutes: 7,
          },
          {
            section: "Iqbal's Complaint & Answer (1912)",
            focus: "The shift from institutional defense to internal self-critique and spiritual revival.",
            estMinutes: 10,
          },
        ],
        mustKnowQuotesOrRules: [
          {
            text: "Rather than speaking of decline, what occurred was an adjustment of Ottoman methods of rule to changing circumstances.",
            sourceRef: "[§1] p. 1",
            whyItMatters: "Anchors the structural argument against lazy 'sick man of Europe' caricatures.",
          },
          {
            text: "Advancing on the town at daybreak like a swarm of locusts... materialists who use religious language as an instrument of conquest.",
            sourceRef: "[§2] p. 2",
            whyItMatters: "Shows that Al-Jabarti recognized Napoleon's proclamation as ideological warfare, not sincere diplomacy.",
          },
          {
            text: "Stagnation came not from external superiority alone, but from abandoning active moral discipline.",
            sourceRef: "[§4] p. 4",
            whyItMatters: "Captures the twist in Jawab-i-Shikwa: responsibility turns inward.",
          },
        ],
        keyConcepts: [
          {
            key: "adjustment-not-decline",
            label: "Adjustment vs. Decline",
            oneLine: "18th-century Ottoman decentralization rebalanced central and provincial power rather than collapsing outright.",
          },
          {
            key: "jabarti-critique",
            label: "Al-Jabarti's Line-by-Line Critique",
            oneLine: "Dissects Napoleon's 1798 Arabic proclamation on both grammar and theology to expose conquest beneath rhetoric.",
          },
          {
            key: "tanzimat-tradeoff",
            label: "Tanzimat Centralization",
            oneLine: "Defensive modernization adopted European legal and fiscal forms while eroding traditional ulama mediation.",
          },
          {
            key: "iqbal-reckoning",
            label: "Iqbal's Internal Reckoning",
            oneLine: "Argues revival requires renewing internal conviction rather than passive imitation of European models.",
          },
        ],
        sections: [
          {
            id: "adjustment",
            heading: "Before 1798: Provincial Autonomy and Shared Cultural Unity",
            bodyMarkdown:
              "Older textbooks described the eighteenth-century Ottoman Empire as simply decaying. Recent structural histories correct that picture: power devolved from Istanbul to provincial notables (*ayan*), merchant networks, and local *ulama* who mediated between state taxation and urban life [cite:0]. Even where imperial borders frayed, madrasas, Sufi orders, and pilgrimage routes knitted together a shared intellectual world.",
            takeaway: "The 1700s were a negotiated rebalancing of imperial power; the true rupture arrived with industrial European military power.",
            examTrap: "Do not equate political decentralization with cultural fragmentation. Cultural and scholarly networks remained remarkably unified across borders.",
            citationIndices: [0],
          },
          {
            id: "jabarti",
            heading: "1798: Napoleon in Cairo and Al-Jabarti's Demolition",
            bodyMarkdown:
              "Napoleon's 1798 invasion of Egypt shocked urban elites not only militarily but ideologically [cite:1]. Bonaparte distributed an Arabic proclamation claiming the French respected Islam and had come to liberate Egyptians from Mamluk tyranny. Abd al-Rahman al-Jabarti read the text as a jurist and philologist, mocking its clumsy Arabic and attacking French claims of revolutionary equality as cynical cover for materialist conquest [cite:1].",
            takeaway: "Al-Jabarti saw immediately that Enlightenment vocabulary could serve as a weapon of imperial occupation.",
            examTrap: "Al-Jabarti did not simply admire or simply ignore the French: he acknowledged their discipline and science while ruthlessly critiquing their political hypocrisy.",
            citationIndices: [1],
          },
          {
            id: "tanzimat",
            heading: "Defensive Modernization: Tanzimat and the Global Economy",
            bodyMarkdown:
              "Between 1839 and 1876, Ottoman reformers enacted the Tanzimat decrees to centralize taxation, modernize armies, and create new civil courts [cite:2]. At the same time, commercial treaties pulled regional economies into exporting raw cotton and grain while importing European factory textiles [cite:2]. The reform program strengthened central state machinery, but displaced local craft guilds and shrank the institutional authority of the *ulama*.",
            takeaway: "Modernizing on European terms solved immediate military pressures while creating lasting domestic tension over law and identity.",
            citationIndices: [2],
          },
          {
            id: "iqbal",
            heading: "1912: Muhammad Iqbal Turns the Indictment Inward",
            bodyMarkdown:
              "Writing over a century after Napoleon's landing, Muhammad Iqbal framed the crisis in two paired poems [cite:3]. *Shikwa* (The Complaint) voices bitter grief to God over Muslim humiliation despite past devotion. *Jawab-i-Shikwa* (The Answer) reverses the accusation: believers became Muslim in name only, fractured by sectarianism and passive imitation. True revival, Iqbal argued, could not be imported wholesale from Europe [cite:3].",
            takeaway: "Across the arc from 1798 to 1912, the debate shifts from how to repel an army to how to rebuild a civilization from within.",
            citationIndices: [3],
          },
        ],
      },
      interactiveLab: {
        type: "comparison_matrix",
        title: "Three Perspectives on Imperial Crisis & Reform",
        subtitle:
          "Compare how Ottoman Tanzimat statesmen, eyewitness chronicler Al-Jabarti, and poet-philosopher Iqbal diagnosed the same century of upheaval.",
        subjects: [
          { id: "jabarti", name: "Al-Jabarti (1798)", roleOrEra: "Cairo scholar & eyewitness" },
          { id: "tanzimat", name: "Tanzimat Statesmen (1839)", roleOrEra: "Ottoman central reformers" },
          { id: "iqbal", name: "Muhammad Iqbal (1912)", roleOrEra: "Poet & philosopher" },
        ],
        dimensions: [
          {
            dimension: "Primary Diagnosis of Crisis",
            cells: [
              {
                subjectId: "jabarti",
                summary: "Mamluk negligence left defenses weak before a ruthless, ideologically alien European invader.",
                citationRef: "[§2]",
              },
              {
                subjectId: "tanzimat",
                summary: "Decentralized tax farming and outdated military and legal structures cannot match industrial states.",
                citationRef: "[§3]",
              },
              {
                subjectId: "iqbal",
                summary: "Internal spiritual exhaustion, sectarianism, and passive imitation hollowed out the community first.",
                citationRef: "[§4]",
              },
            ],
            keyContrast: "Blame shifts steadily inward across the century, from external shock (1798) to state structure (1839) to moral agency (1912).",
          },
          {
            dimension: "Attitude Toward European Models",
            cells: [
              {
                subjectId: "jabarti",
                summary: "Deeply skeptical: calls revolutionary rhetoric hypocritical cover for materialist domination.",
                citationRef: "[§2]",
              },
              {
                subjectId: "tanzimat",
                summary: "Selective adoption: borrows European civil codes, ministries, and military organization to survive.",
                citationRef: "[§3]",
              },
              {
                subjectId: "iqbal",
                summary: "Rejects blind Westernization: warns that adopting foreign forms without inner renewal deepens alienation.",
                citationRef: "[§4]",
              },
            ],
            keyContrast: "Tanzimat reformers treat European institutions as survival tools; both Al-Jabarti and Iqbal see hidden cultural costs.",
          },
          {
            dimension: "Role of Traditional Scholars (Ulama)",
            cells: [
              {
                subjectId: "jabarti",
                summary: "Moral witnesses and intellectual critics, though militarily unable to stop the occupation.",
                citationRef: "[§2]",
              },
              {
                subjectId: "tanzimat",
                summary: "Gradually sidelined as new secular state courts and ministries absorb legal and educational authority.",
                citationRef: "[§3]",
              },
              {
                subjectId: "iqbal",
                summary: "Largely bypassed: the poet speaks directly to God and calls for personal, collective awakening.",
                citationRef: "[§4]",
              },
            ],
            keyContrast: "Tracking the ulama reveals the institutional arc of the century: from central urban mediators to marginalized critics.",
          },
        ],
        predictChallenge: {
          prompt:
            "If an exam essay asks you to contrast how Al-Jabarti (1798) and Muhammad Iqbal (1912) explain Muslim political weakness, which distinction is sharpest?",
          options: [
            "Al-Jabarti focuses on immediate Mamluk military negligence and French ideological deceit, while Iqbal turns the critique inward onto spiritual complacency and sectarianism.",
            "Both writers blame Tanzimat commercial treaties exclusively for weakening local artisans.",
            "Al-Jabarti embraces Napoleon's legal equality, whereas Iqbal rejects all modern education.",
          ],
          correctIndex: 0,
          explanation:
            "Al-Jabarti reacts to a concrete 1798 military and ideological shock [cite:1], whereas Iqbal a century later uses Jawab-i-Shikwa to indict internal moral stagnation [cite:3].",
        },
      },
      secondaryVisual: {
        type: "concept_map",
        title: "Cause-and-Effect Map of the 19th-Century Transformation",
        subtitle: "Click any node to see how military shocks, trade treaties, and legal reforms fed into the identity debates of 1912.",
        nodes: [
          {
            id: "devolution",
            label: "18th-C. Provincial Balance",
            category: "core",
            summary: "Ottoman power adjusted between Istanbul, provincial notables, and ulama while preserving shared cultural unity.",
            citationRef: "[§1]",
          },
          {
            id: "napoleon",
            label: "1798 Egypt Expedition",
            category: "evidence",
            summary: "Napoleon's military landing and Arabic proclamation exposed both the weapons gap and Enlightenment propaganda.",
            citationRef: "[§2]",
          },
          {
            id: "tanzimat",
            label: "Tanzimat Centralization",
            category: "mechanism",
            summary: "Top-down fiscal, military, and legal reforms modernized the state apparatus while narrowing shari'a court jurisdiction.",
            citationRef: "[§3]",
          },
          {
            id: "trade",
            label: "Raw-Material Trade Shift",
            category: "mechanism",
            summary: "Free-trade treaties turned provinces into raw-material exporters and finished-goods importers, eroding local guilds.",
            citationRef: "[§3]",
          },
          {
            id: "ulama",
            label: "Shrinking Ulama Role",
            category: "implication",
            summary: "Traditional scholarly mediators lost institutional control over law and education to state ministries.",
            citationRef: "[§3]",
          },
          {
            id: "iqbal",
            label: "Iqbal's 1912 Self-Critique",
            category: "implication",
            summary: "Framed renewal as an internal spiritual responsibility rather than passive copying of Western forms.",
            citationRef: "[§4]",
          },
        ],
        edges: [
          { from: "devolution", to: "napoleon", relation: "disrupted by" },
          { from: "napoleon", to: "tanzimat", relation: "triggered defensive" },
          { from: "tanzimat", to: "ulama", relation: "sidelined" },
          { from: "trade", to: "tanzimat", relation: "pressured fiscal base" },
          { from: "ulama", to: "iqbal", relation: "bypassed in" },
        ],
        predictChallenge: {
          prompt: "Which link best explains why local artisan guilds struggled during the Tanzimat period?",
          options: [
            "Commercial treaties increased imports of European factory textiles while provinces shifted toward exporting raw cotton and grain.",
            "Sufi orders banned urban craft production in 1839.",
            "Al-Jabarti ordered provincial notables to close regional ports.",
          ],
          correctIndex: 0,
          explanation:
            "Integration into European industrial trade favored raw-material exports and cheap manufactured imports, squeezing local guilds [cite:2].",
        },
      },
      problemSet: {
        instructions:
          "Pick the strongest analytical move at each step before revealing the full explanation, then write a concise essay response for point-by-point rubric feedback.",
        problems: [
          {
            id: "ottoman-essay-1",
            title: "Decline Myth vs. Structural Rupture",
            conceptKey: "adjustment-not-decline",
            difficulty: "Applied",
            scenarioMarkdown:
              "An exam prompt states: *'The Ottoman Empire collapsed steadily from 1700 onward because provincial elites destroyed its unity, leaving no response to Europe except total Westernization.'* Evaluate this claim using all three reading perspectives [cite:0] [cite:1] [cite:3].",
            steps: [
              {
                stepNumber: 1,
                title: "Challenge the 18th-century premise",
                leadPrompt: "What is the sharpest historical correction to the prompt's claim about the 1700s?",
                leadOptions: [
                  "Distinguish administrative devolution (adjustment) from cultural collapse: shared madrasas, Sufi orders, and trade still unified the region.",
                  "Agree that 18th-century provincial elites eliminated all central legitimacy.",
                  "Argue that European armies occupied Istanbul in 1750.",
                ],
                correctOptionIndex: 0,
                leadFeedback: "Exact distinction: political adjustment is not cultural disintegration.",
                revealedDerivation:
                  "Historians replace the 'steady decline' trope with **adjustment** [cite:0]. Provincial *ayan* and local *ulama* shared power with Istanbul while religious, legal, and commercial networks kept the broader Islamic world culturally connected.",
              },
              {
                stepNumber: 2,
                title: "Identify the true 19th-century turning point",
                leadPrompt: "How does Al-Jabarti's 1798 chronicle sharpen your thesis?",
                leadOptions: [
                  "It shows the rupture was both military and ideological: France deployed Enlightenment rhetoric as an instrument of conquest.",
                  "It proves Egyptian scholars welcomed Napoleon's administrative reforms without criticism.",
                  "It demonstrates that trade treaties were already complete before 1798.",
                ],
                correctOptionIndex: 0,
                leadFeedback: "Right: Al-Jabarti treats the Arabic proclamation as ideological warfare, not neutral diplomacy.",
                revealedDerivation:
                  "In 1798, Al-Jabarti documented both Mamluk unpreparedness and Napoleon's cynical attempt to cloak occupation in Islamic language [cite:1]. This makes 1798 a qualitative hinge rather than gradual drift.",
              },
              {
                stepNumber: 3,
                title: "Nuance the response: Tanzimat vs. Iqbal",
                leadPrompt: "Why is 'total Westernization' an inaccurate summary of the response?",
                leadOptions: [
                  "Tanzimat statesmen borrowed state machinery defensively, while thinkers like Iqbal explicitly rejected blind Westernization in favor of internal renewal.",
                  "No Ottoman official ever adopted secular legal codes.",
                  "Iqbal argued that importing European factories was the sole path to revival.",
                ],
                correctOptionIndex: 0,
                leadFeedback: "Spot on: juxtaposing Tanzimat statecraft with Iqbal's critique gives your essay genuine nuance.",
                revealedDerivation:
                  "Tanzimat reforms centralized taxes and courts to survive European pressure [cite:2], yet by 1912 Iqbal warned in *Jawab-i-Shikwa* that imitation without moral conviction deepened crisis [cite:3].",
              },
            ],
            synthesisPrompt:
              "In 4 to 6 sentences, write a thesis-driven response refuting the oversimplified prompt by weaving together 18th-century adjustment, Al-Jabarti's 1798 critique, Tanzimat trade-offs, and Iqbal's 1912 self-critique.",
            modelAnswer:
              "The prompt mischaracterizes both the eighteenth-century baseline and the range of nineteenth-century responses. Rather than collapsing after 1700, the Ottoman order adjusted by sharing authority with provincial notables while madrasas, Sufi orders, and merchants preserved cultural unity. The true rupture arrived with qualitatively stronger European military and industrial power, vividly captured in Al-Jabarti's 1798 eyewitness account dismantling Napoleon's Arabic proclamation as cynical cover for conquest. Responses were never simple Westernization: Tanzimat reformers selectively centralized ministries and civil courts to preserve the state even as trade treaties weakened guilds and sidelined the ulama, while Muhammad Iqbal in 1912 rejected blind imitation altogether, arguing that revival required internal spiritual and moral discipline.",
            rubricCriteria: [
              { criterion: "Distinguishes 18th-century adjustment and cultural unity from simple decline", points: 3 },
              { criterion: "Uses Al-Jabarti (1798) to explain both military and ideological rupture", points: 3 },
              { criterion: "Contrasts Tanzimat defensive modernization with Iqbal's critique of imitation", points: 4 },
            ],
          },
        ],
      },
      audioBriefing: {
        title: "From 1798 Cairo to 1912 Lahore: Decline Myth or Rupture?",
        durationLabel: "3 min seminar",
        summary: "Alex and Sam unpack why historians reject the simple 'decline' narrative and compare Al-Jabarti, Tanzimat reformers, and Muhammad Iqbal.",
        turns: [
          {
            speaker: "Alex",
            text: "Okay, let's cut straight to the exam trap here. Whenever people hear eighteenth-century Ottoman Empire, they automatically write 'long slow decline.' Why do historians push back so hard on that?",
            citationRef: "[§1]",
          },
          {
            speaker: "Sam",
            text: "Because decentralization is not the same thing as collapse. In the 1700s, Istanbul negotiated power with provincial notables and local scholars, while madrasas, Sufi orders, and trade kept the whole region culturally connected.",
            citationRef: "[§1]",
          },
          {
            speaker: "Alex",
            text: "So if the 1700s were an adjustment, what actually breaks the system open in 1798?",
            citationRef: "[§2]",
          },
          {
            speaker: "Sam",
            text: "Napoleon landing in Alexandria. And what makes Al-Jabarti's chronicle so electric to read is that he doesn't just describe the military shock. He picks up Napoleon's Arabic flyer and tears it apart line by line.",
            citationRef: "[§2]",
          },
          {
            speaker: "Alex",
            text: "Wait, Napoleon wrote an Arabic proclamation claiming to respect Islam? And Al-Jabarti called his bluff?",
            citationRef: "[§2]",
          },
          {
            speaker: "Sam",
            text: "Completely. Al-Jabarti mocked the clumsy grammar and pointed out that French revolutionary slogans were being used as ideological cover for conquest. You see an intellectual confronting Enlightenment power in real time.",
            citationRef: "[§2]",
          },
          {
            speaker: "Alex",
            text: "Then a few decades later we get the Tanzimat reforms. Did centralizing ministries and courts fix the problem?",
            citationRef: "[§3]",
          },
          {
            speaker: "Sam",
            text: "It strengthened the central state, sure, but at a real cost. Free-trade treaties turned provinces into raw-material suppliers for European factories, squeezing local guilds, while secular courts sidelined the traditional ulama.",
            citationRef: "[§3]",
          },
          {
            speaker: "Alex",
            text: "Which sets up Muhammad Iqbal in 1912. I love the twist between his two poems: the Complaint blames circumstance, and then the Answer flips the mirror right back onto the believers themselves.",
            citationRef: "[§4]",
          },
          {
            speaker: "Sam",
            text: "Exactly. In just over a century, the debate moves from 'how do we repel Napoleon's army' to 'how do we rebuild inner conviction without blindly copying Europe.' Nail that three-step arc and you own the whole unit.",
            citationRef: "[§4]",
          },
        ],
      },
      reviewItems: [
        {
          conceptKey: "adjustment-not-decline",
          conceptLabel: "Adjustment vs. Decline",
          prompt: {
            kind: "flashcard",
            front: "Why do historians prefer 'adjustment' over 'decline' to describe the 18th-century Ottoman Empire?",
            back: "Power rebalanced between Istanbul and provincial notables (ayan), while madrasas, Sufi orders, and merchant ties maintained deep cultural unity across borders.",
            hint: "Separate administrative decentralization from cultural collapse.",
            citationPage: 1,
          },
        },
        {
          conceptKey: "jabarti-critique",
          conceptLabel: "Al-Jabarti's Critique",
          prompt: {
            kind: "mcq",
            question: "How did Abd al-Rahman al-Jabarti respond to Napoleon's 1798 Arabic proclamation in Cairo?",
            options: [
              "He dissected its Arabic grammar and theology line by line to expose conquest behind friendly rhetoric.",
              "He endorsed French revolutionary equality as identical to Ottoman law.",
              "He ignored the proclamation and focused only on agricultural prices.",
              "He negotiated a trade treaty with Alexandria's merchants.",
            ],
            correctIndex: 0,
            explanation: "Al-Jabarti treated Napoleon's proclamation as cynical materialist propaganda masked in religious vocabulary.",
            citationPage: 2,
          },
        },
        {
          conceptKey: "tanzimat-tradeoff",
          conceptLabel: "Tanzimat Centralization",
          prompt: {
            kind: "cloze",
            promptWithBlank: "During the Tanzimat era (1839 to 1876), free-trade treaties shifted regional economies toward exporting {{blank}} and importing European manufactured textiles.",
            answer: "raw materials",
            acceptableAliases: ["raw cotton and grain", "raw cotton", "agricultural goods"],
            explanation: "Exporting raw cotton and grain while importing factory-made textiles weakened local urban craft guilds.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "iqbal-reckoning",
          conceptLabel: "Iqbal's Internal Reckoning",
          prompt: {
            kind: "flashcard",
            front: "What is the central reversal between Iqbal's Shikwa (Complaint) and Jawab-i-Shikwa (Answer)?",
            back: "Shikwa asks God why faithful Muslims are humiliated; Jawab-i-Shikwa replies that stagnation stems from sectarianism, passive imitation, and abandoning active moral discipline.",
            citationPage: 4,
          },
        },
        {
          conceptKey: "tanzimat-tradeoff",
          conceptLabel: "Tanzimat Centralization",
          prompt: {
            kind: "mcq",
            question: "Which institutional group saw its mediating authority steadily shrink as Tanzimat secular courts and ministries expanded?",
            options: [
              "The traditional ulama (religious scholars and jurists)",
              "European textile exporters",
              "Central tax ministries in Istanbul",
              "Foreign consular officers",
            ],
            correctIndex: 0,
            explanation: "New state ministries and European-inspired civil courts absorbed legal and educational roles long held by the ulama.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "jabarti-critique",
          conceptLabel: "Al-Jabarti's Critique",
          prompt: {
            kind: "cloze",
            promptWithBlank: "Al-Jabarti described the French army arriving at Alexandria at daybreak like a swarm of {{blank}}.",
            answer: "locusts",
            acceptableAliases: ["a swarm of locusts"],
            explanation: "The vivid phrase captures the sudden psychological shock of the 1798 invasion.",
            citationPage: 2,
          },
        },
        {
          conceptKey: "iqbal-reckoning",
          conceptLabel: "Iqbal's Internal Reckoning",
          prompt: {
            kind: "mini_problem",
            prompt: "In 2 sentences, explain how the changing role of the ulama connects 18th-century Ottoman society, 1798 Cairo, and Iqbal's 1912 poems.",
            keyResult: "Central mediators -> sidelined eyewitnesses -> bypassed entirely",
            solutionSteps:
              "1. In the 1700s, the ulama anchored urban law and education. 2. In 1798, Al-Jabarti could critique Napoleon intellectually but could not stop military occupation. 3. After Tanzimat centralization, Iqbal in 1912 bypasses institutional clerics altogether and stages a direct dialogue between the believer and God.",
            citationPage: 4,
          },
        },
        {
          conceptKey: "adjustment-not-decline",
          conceptLabel: "Adjustment vs. Decline",
          prompt: {
            kind: "mcq",
            question: "Which factor best preserved unity across the 18th-century Islamic world despite provincial political autonomy?",
            options: [
              "Shared madrasa curricula, Sufi orders, and pilgrimage routes",
              "A single unified European civil code",
              "Direct telegraphic communication from Istanbul",
              "Uniform industrial factory guilds",
            ],
            correctIndex: 0,
            explanation: "Scholarly, devotional, and pilgrimage networks crossed political borders and sustained a shared worldview.",
            citationPage: 1,
          },
        },
      ],
    },
  },
  {
    slug: "synaptic-transmission-plasticity",
    sourceTitle:
      "Cellular Neuroscience Notes: Action Potentials, Chemical Synapses & NMDA-Dependent Long-Term Potentiation",
    chunks: [
      {
        pageNumber: 1,
        heading: "1.1 Resting Potential and the All-or-None Action Potential",
        content:
          "At rest, a typical mammalian neuron holds a membrane potential near -70 mV because leak potassium channels keep the membrane far more permeable to K+ than Na+, while the Na+/K+ ATPase pump maintains concentration gradients (3 Na+ out, 2 K+ in). When excitatory inputs depolarize the axon hillock past threshold (roughly -55 mV), voltage-gated Na+ channels open rapidly in a positive-feedback loop, driving the membrane toward +40 mV. Within about 1 millisecond, Na+ channels inactivate while delayed voltage-gated K+ channels open to repolarize and briefly hyperpolarize the membrane, enforcing an absolute refractory period that ensures one-way propagation.",
      },
      {
        pageNumber: 2,
        heading: "1.2 Calcium Influx and Synaptic Vesicle Fusion",
        content:
          "When the action potential reaches the presynaptic axon terminal, depolarization opens voltage-gated Ca2+ channels. Extracellular Ca2+ rushes down its steep electrochemical gradient into the terminal and binds synaptotagmin on docked synaptic vesicles. Synaptotagmin catalyzes SNARE protein zippering, fusing vesicles with the active-zone membrane and releasing neurotransmitter (such as glutamate or GABA) into the 20-nanometer synaptic cleft by exocytosis.",
      },
      {
        pageNumber: 3,
        heading: "1.3 Postsynaptic Integration: EPSPs, IPSPs, and Ionotropic Receptors",
        content:
          "Neurotransmitters bind receptors on the postsynaptic dendrite. Glutamate binding AMPA receptors opens Na+/K+ channels, producing net inward Na+ current and an Excitatory Postsynaptic Potential (EPSP). GABA binding GABA-A receptors opens Cl- channels, hyperpolarizing or shunting the membrane to produce an Inhibitory Postsynaptic Potential (IPSP). Because single EPSPs are small (often 0.5 to 2 mV), neurons integrate dozens of inputs through spatial summation (multiple synapses firing together) and temporal summation (rapid bursts at one synapse).",
      },
      {
        pageNumber: 4,
        heading: "1.4 NMDA Coincidence Detection and Long-Term Potentiation (LTP)",
        content:
          "Long-Term Potentiation (LTP) strengthens synapses that fire together and is a primary cellular mechanism of memory formation. The NMDA glutamate receptor acts as a molecular coincidence detector: opening it requires BOTH presynaptic glutamate binding AND strong postsynaptic depolarization (provided by AMPA activation) to expel the Mg2+ ion blocking the NMDA pore. Once unblocked, Ca2+ enters the postsynaptic spine, activating CaMKII kinase, which drives insertion of additional AMPA receptors into the postsynaptic membrane so future signals evoke larger EPSPs.",
      },
    ],
    bundle: {
      title: "Action Potentials, Synaptic Transmission & Memory Plasticity",
      subtitle:
        "Trace every ion channel from spike initiation to vesicle exocytosis and NMDA coincidence detection in Long-Term Potentiation.",
      subject: "Neuroscience & Biology",
      difficulty: "Intermediate",
      studyGuide: {
        overview:
          "Neural signaling converts electrical spikes into chemical release and back into graded electrical signals, then rewires synapse strength when two neurons fire together. Mastering the exact ion responsible at each stage (Na+, K+, Ca2+, Cl-, and the Mg2+ NMDA plug) unlocks nearly every cellular neurobiology exam question.",
        readingTriage: [
          {
            section: "Spike Generation & Refractory Period",
            focus: "Why voltage-gated Na+ inactivation forces one-way action potential propagation.",
            estMinutes: 6,
          },
          {
            section: "Presynaptic Ca2+ & SNARE Exocytosis",
            focus: "How Ca2+ + synaptotagmin translate an electrical spike into neurotransmitter release.",
            estMinutes: 6,
          },
          {
            section: "AMPA vs. GABA-A Integration",
            focus: "Spatial vs. temporal summation of small graded potentials.",
            estMinutes: 5,
          },
          {
            section: "NMDA Receptor & LTP (High-Yield)",
            focus: "The dual requirement (glutamate + depolarization to expel Mg2+) that drives CaMKII and AMPA insertion.",
            estMinutes: 8,
          },
        ],
        mustKnowQuotesOrRules: [
          {
            text: "Absolute refractory period = voltage-gated Na+ channels locked in the inactivated state, preventing backward propagation.",
            sourceRef: "[§1] p. 1",
            whyItMatters: "Explains both maximum firing frequency and unidirectional travel down the axon.",
          },
          {
            text: "No extracellular Ca2+ = action potential still arrives at the terminal, but zero neurotransmitter is released.",
            sourceRef: "[§2] p. 2",
            whyItMatters: "Classic lab-knockout question testing whether you separate axonal conduction from synaptic release.",
          },
          {
            text: "NMDA receptor = molecular AND-gate: requires presynaptic glutamate AND postsynaptic depolarization to eject Mg2+.",
            sourceRef: "[§4] p. 4",
            whyItMatters: "Cellular basis of Hebbian learning ('cells that fire together wire together').",
          },
        ],
        keyConcepts: [
          {
            key: "action-potential",
            label: "Action Potential & Refractory State",
            oneLine: "Fast Na+ influx depolarizes to +40 mV; Na+ inactivation plus delayed K+ efflux enforce one-way spikes.",
          },
          {
            key: "ca-exocytosis",
            label: "Ca2+-Triggered Exocytosis",
            oneLine: "Voltage-gated Ca2+ influx binds synaptotagmin and zippers SNARE proteins to fuse vesicles.",
          },
          {
            key: "epsp-summation",
            label: "EPSP/IPSP Summation",
            oneLine: "AMPA (Na+) excites while GABA-A (Cl-) inhibits; spatial and temporal summation determine threshold crossing.",
          },
          {
            key: "nmda-ltp",
            label: "NMDA Coincidence & LTP",
            oneLine: "Expelling the Mg2+ plug lets Ca2+ enter the postsynaptic spine, activating CaMKII to insert extra AMPA receptors.",
          },
        ],
        sections: [
          {
            id: "spike",
            heading: "1. From -70 mV Rest to an All-or-None Spike",
            bodyMarkdown:
              "Resting membrane potential sits near -70 mV because resting leak channels favor $K^+$ exit while the $Na^+/K^+$ ATPase preserves concentration gradients [cite:0]. Crossing threshold (-55 mV) triggers explosive voltage-gated $Na^+$ opening up to +40 mV. Within 1 ms, $Na^+$ channels switch to an inactivated state while delayed $K^+$ channels repolarize the membrane [cite:0].",
            takeaway: "Action potentials travel only forward because the patch of axon just behind the spike is locked in its absolute refractory period.",
            examTrap: "The Na+/K+ pump does NOT cause the rapid falling phase of a single spike; delayed voltage-gated K+ channels do. The pump restores long-term gradients.",
            citationIndices: [0],
          },
          {
            id: "vesicle",
            heading: "2. Presynaptic Calcium Converts Electricity Into Chemistry",
            bodyMarkdown:
              "Arrival of the spike opens voltage-gated $Ca^{2+}$ channels at the axon terminal [cite:1]. Because intracellular free $Ca^{2+}$ is tiny, calcium floods inward and binds **synaptotagmin**, triggering SNARE complex zippering and fusing neurotransmitter vesicles with the active zone [cite:1].",
            takeaway: "Calcium influx is the mandatory bridge between the arriving action potential and vesicle fusion.",
            citationIndices: [1],
          },
          {
            id: "integration",
            heading: "3. Postsynaptic Summation: AMPA vs. GABA-A",
            bodyMarkdown:
              "Glutamate opens AMPA channels (net $Na^+$ influx -> depolarizing EPSP), whereas GABA opens $GABA_A$ channels ($Cl^-$ influx -> hyperpolarizing or shunting IPSP) [cite:2]. Because a single EPSP is usually only 0.5 to 2 mV, the neuron sums inputs across space (multiple active synapses) and time (rapid repeated pulses) at the axon hillock [cite:2].",
            takeaway: "The axon hillock acts as an analog-to-digital converter: graded synaptic voltages sum until they cross threshold.",
            citationIndices: [2],
          },
          {
            id: "ltp",
            heading: "4. Memory at the Synapse: NMDA Receptors and LTP",
            bodyMarkdown:
              "At rest, even if glutamate binds an NMDA receptor, an extracellular $Mg^{2+}$ ion physically plugs the channel pore [cite:3]. Only when strong AMPA-driven depolarization simultaneously repels $Mg^{2+}$ does $Ca^{2+}$ flow into the postsynaptic dendritic spine. That postsynaptic $Ca^{2+}$ activates **CaMKII**, which recruits additional AMPA receptors into the membrane, making the synapse permanently more sensitive [cite:3].",
            takeaway: "LTP is expressed primarily by inserting MORE AMPA receptors, triggered by Ca2+ passing through unblocked NMDA receptors.",
            examTrap: "Do not confuse presynaptic Ca2+ (triggers vesicle fusion) with postsynaptic Ca2+ through NMDA receptors (triggers CaMKII and LTP).",
            citationIndices: [3],
          },
        ],
      },
      interactiveLab: {
        type: "process_stepper",
        title: "5-Stage Synaptic Signaling & LTP Cascade",
        subtitle: "Step through each ion channel event from spike initiation to long-term synapse strengthening.",
        stages: [
          {
            id: "depol",
            label: "1. Spike Initiation",
            summary: "Summed EPSPs push the axon hillock from -70 mV past -55 mV, opening voltage-gated Na+ channels explosively.",
            metrics: [
              { name: "Peak Voltage", value: "+40 mV", delta: "Na+ influx" },
              { name: "Refractory Lock", value: "~1 ms", delta: "Na+ inactivated" },
              { name: "Direction", value: "One-way", delta: "Toward terminal" },
            ],
            citationRef: "[§1]",
          },
          {
            id: "ca-influx",
            label: "2. Terminal Ca2+ Entry",
            summary: "Spike depolarization opens voltage-gated Ca2+ channels at the active zone; Ca2+ binds synaptotagmin.",
            metrics: [
              { name: "Key Ion", value: "Ca2+", delta: "Presynaptic" },
              { name: "Ca2+ Sensor", value: "Synaptotagmin" },
              { name: "Fusion Engine", value: "SNARE complex" },
            ],
            citationRef: "[§2]",
          },
          {
            id: "ampa",
            label: "3. AMPA Depolarization",
            summary: "Released glutamate binds postsynaptic AMPA receptors, admitting Na+ to generate a fast EPSP.",
            metrics: [
              { name: "Cleft Width", value: "~20 nm" },
              { name: "Single EPSP", value: "0.5 to 2 mV" },
              { name: "NMDA Pore", value: "Still blocked", delta: "Mg2+ plug" },
            ],
            citationRef: "[§3]",
          },
          {
            id: "nmda",
            label: "4. NMDA Unblocking",
            summary: "High-frequency firing strongly depolarizes the spine, electrostatically expelling Mg2+ while glutamate is bound.",
            metrics: [
              { name: "Gate Logic", value: "AND-gate", delta: "Glutamate + Vm" },
              { name: "Expelled Ion", value: "Mg2+" },
              { name: "Influx Ion", value: "Ca2+", delta: "Postsynaptic" },
            ],
            citationRef: "[§4]",
          },
          {
            id: "ltp-insert",
            label: "5. CaMKII & AMPA Insertion",
            summary: "Postsynaptic Ca2+ activates CaMKII, trafficking new AMPA receptors into the spine membrane so future EPSPs grow larger.",
            metrics: [
              { name: "Key Kinase", value: "CaMKII" },
              { name: "Structural Change", value: "+AMPA receptors" },
              { name: "Outcome", value: "LTP", delta: "Stronger synapse" },
            ],
            citationRef: "[§4]",
          },
        ],
        predictChallenge: {
          prompt:
            "Suppose a researcher adds a drug (APV) that selectively blocks NMDA receptors, while leaving AMPA receptors untouched. What happens during normal low-frequency signaling vs. LTP induction?",
          options: [
            "Normal baseline EPSPs still occur via AMPA receptors, but high-frequency LTP fails to induce.",
            "All baseline synaptic transmission stops immediately because AMPA requires NMDA to open.",
            "Action potentials can no longer propagate down the presynaptic axon.",
          ],
          correctIndex: 0,
          explanation:
            "Baseline transmission is carried mainly by AMPA receptors (NMDA is Mg2+-blocked at rest), while blocking NMDA prevents postsynaptic Ca2+ entry and blocks LTP [cite:3].",
        },
      },
      secondaryVisual: {
        type: "concept_map",
        title: "Ion & Receptor Roles Across the Synapse",
        subtitle: "Click any component to keep presynaptic release and postsynaptic plasticity completely distinct.",
        nodes: [
          {
            id: "vg-na",
            label: "Voltage-Gated Na+",
            category: "mechanism",
            summary: "Drives the rapid upstroke of the action potential and locks into inactivation to prevent backward firing.",
            citationRef: "[§1]",
          },
          {
            id: "pre-ca",
            label: "Presynaptic Ca2+",
            category: "mechanism",
            summary: "Binds synaptotagmin to trigger SNARE-mediated vesicle fusion and neurotransmitter release.",
            citationRef: "[§2]",
          },
          {
            id: "ampa",
            label: "AMPA Receptor",
            category: "core",
            summary: "Fast glutamate-gated Na+/K+ channel responsible for baseline EPSPs and initial spine depolarization.",
            citationRef: "[§3]",
          },
          {
            id: "nmda",
            label: "NMDA Receptor",
            category: "core",
            summary: "Coincidence detector blocked by Mg2+ at rest; admits postsynaptic Ca2+ only when glutamate and depolarization coincide.",
            citationRef: "[§4]",
          },
          {
            id: "camkii",
            label: "CaMKII -> +AMPA",
            category: "implication",
            summary: "Activated by postsynaptic Ca2+ to traffic extra AMPA receptors into the postsynaptic membrane (LTP).",
            citationRef: "[§4]",
          },
        ],
        edges: [
          { from: "vg-na", to: "pre-ca", relation: "depolarizes terminal" },
          { from: "pre-ca", to: "ampa", relation: "releases glutamate onto" },
          { from: "ampa", to: "nmda", relation: "depolarizes to expel Mg2+" },
          { from: "nmda", to: "camkii", relation: "admits Ca2+ to activate" },
          { from: "camkii", to: "ampa", relation: "inserts additional" },
        ],
        predictChallenge: {
          prompt: "Why does removing extracellular Mg2+ from a bath solution make NMDA receptors open even during weak, low-frequency stimulation?",
          options: [
            "Without Mg2+ plugging the pore, glutamate binding alone is enough to open the NMDA channel at resting voltage.",
            "Removing Mg2+ directly activates SNARE proteins in the presynaptic axon.",
            "Without Mg2+, GABA-A receptors become excitatory.",
          ],
          correctIndex: 0,
          explanation: "Extracellular Mg2+ provides the voltage-dependent pore block that turns NMDA into a coincidence detector [cite:3].",
        },
      },
      problemSet: {
        instructions:
          "Test your mechanism troubleshooting step by step before revealing the explanation, then write a concise experimental prediction for rubric grading.",
        problems: [
          {
            id: "neuro-knockout-1",
            title: "Pharmacology Knockout Troubleshooting",
            conceptKey: "nmda-ltp",
            difficulty: "Applied",
            scenarioMarkdown:
              "In a hippocampal slice experiment, a student stimulates presynaptic CA3 axons while recording EPSPs in a postsynaptic CA1 neuron. Predict the effect of two separate interventions: (1) bathing the slice in a **Ca2+-free solution**, and (2) clamping the postsynaptic neuron at **-80 mV** during strong presynaptic glutamate bursts [cite:1] [cite:3].",
            steps: [
              {
                stepNumber: 1,
                title: "Diagnose the Ca2+-free bath",
                leadPrompt: "In a Ca2+-free extracellular bath, what fails first?",
                leadOptions: [
                  "Action potentials still reach the presynaptic terminal, but vesicle fusion stops because synaptotagmin receives no Ca2+.",
                  "The presynaptic axon cannot generate any action potential because Na+ channels require Ca2+.",
                  "AMPA receptors open even wider to compensate.",
                ],
                correctOptionIndex: 0,
                leadFeedback: "Exact: axonal spikes rely on Na+/K+, whereas transmitter exocytosis requires presynaptic Ca2+.",
                revealedDerivation:
                  "Removing extracellular $Ca^{2+}$ leaves voltage-gated $Na^+$ spikes intact along the axon, but prevents $Ca^{2+}$ influx at the active zone, halting synaptotagmin/SNARE vesicle fusion and abolishing postsynaptic EPSPs [cite:1].",
              },
              {
                stepNumber: 2,
                title: "Diagnose the -80 mV voltage clamp during glutamate bursts",
                leadPrompt: "If the postsynaptic neuron is clamped at -80 mV while glutamate floods the cleft, what happens to LTP?",
                leadOptions: [
                  "LTP fails because -80 mV keeps Mg2+ lodged inside the NMDA receptor pore, blocking postsynaptic Ca2+ entry.",
                  "LTP doubles because glutamate binding alone opens NMDA receptors maximally at -80 mV.",
                  "Presynaptic vesicles stop releasing glutamate.",
                ],
                correctOptionIndex: 0,
                leadFeedback: "Spot on: NMDA needs BOTH glutamate AND postsynaptic depolarization.",
                revealedDerivation:
                  "At -80 mV, the negative interior pulls extracellular $Mg^{2+}$ tightly into the NMDA pore [cite:3]. Even abundant glutamate cannot admit postsynaptic $Ca^{2+}$, so CaMKII is never activated and LTP does not occur.",
              },
            ],
            synthesisPrompt:
              "In 3 to 5 sentences, explain how these two experiments together demonstrate the difference between presynaptic Ca2+ signaling and postsynaptic Ca2+ coincidence detection.",
            modelAnswer:
              "In the Ca2+-free bath, presynaptic action potentials still arrive at the axon terminal, yet synaptic transmission fails because extracellular Ca2+ cannot enter through voltage-gated calcium channels to bind synaptotagmin and drive SNARE vesicle fusion. In the -80 mV voltage-clamp experiment, presynaptic glutamate release occurs normally, but LTP is blocked because the hyperpolarized postsynaptic membrane keeps Mg2+ plugged inside the NMDA receptor pore, preventing postsynaptic Ca2+ influx and CaMKII activation. Together, they show that presynaptic Ca2+ triggers transmitter release for any signal, whereas postsynaptic Ca2+ through NMDA receptors specifically encodes coincidence between presynaptic activity and postsynaptic depolarization.",
            rubricCriteria: [
              { criterion: "Correctly isolates presynaptic Ca2+ + synaptotagmin/SNARE exocytosis in the Ca2+-free bath", points: 4 },
              { criterion: "Explains Mg2+ NMDA pore block at -80 mV preventing postsynaptic Ca2+ and CaMKII/LTP", points: 4 },
              { criterion: "Clearly contrasts the presynaptic vs. postsynaptic roles of Ca2+", points: 2 },
            ],
          },
        ],
      },
      audioBriefing: {
        title: "Why Your Brain Needs a Magnesium Plug to Form Memories",
        durationLabel: "3 min seminar",
        summary: "Alex and Sam trace one signal across a synapse and clear up the #1 neuroscience exam mix-up between presynaptic and postsynaptic calcium.",
        turns: [
          {
            speaker: "Alex",
            text: "Wait, calcium shows up twice in synaptic neurobiology and I always mix up which one does what. Can we separate them cleanly?",
            citationRef: "[§2]",
          },
          {
            speaker: "Sam",
            text: "Yes, think of it as two different rooms. In the presynaptic axon terminal, calcium is the trigger that makes vesicles fuse and dump neurotransmitter into the cleft via synaptotagmin and SNARE proteins.",
            citationRef: "[§2]",
          },
          {
            speaker: "Alex",
            text: "Got it, so no presynaptic calcium means no message leaves the first neuron, even if the action potential arrived fine.",
            citationRef: "[§2]",
          },
          {
            speaker: "Sam",
            text: "Exactly. Now cross the 20-nanometer gap into the postsynaptic dendrite. Normal signals hit AMPA receptors, sodium rushes in, and you get a quick EPSP. Meanwhile, NMDA receptors are sitting right next door plugged by a magnesium ion.",
            citationRef: "[§3]",
          },
          {
            speaker: "Alex",
            text: "Why would evolution put a magnesium cork inside a glutamate receptor?",
            citationRef: "[§4]",
          },
          {
            speaker: "Sam",
            text: "To build a hardware AND-gate for memory. The magnesium plug pops out only when the postsynaptic neuron is already strongly depolarized at the exact same moment presynaptic glutamate arrives.",
            citationRef: "[§4]",
          },
          {
            speaker: "Alex",
            text: "And once magnesium pops out, THAT is the second calcium signal?",
            citationRef: "[§4]",
          },
          {
            speaker: "Sam",
            text: "Boom. Postsynaptic calcium enters through NMDA, wakes up CaMKII kinase, and CaMKII ships extra AMPA receptors to the surface. Next time that synapse fires, the response is louder. That is Long-Term Potentiation.",
            citationRef: "[§4]",
          },
        ],
      },
      reviewItems: [
        {
          conceptKey: "action-potential",
          conceptLabel: "Action Potential",
          prompt: {
            kind: "flashcard",
            front: "Why can an action potential only propagate forward down an axon instead of bouncing backward?",
            back: "The membrane patch just behind the spike is in its absolute refractory period because voltage-gated Na+ channels are temporarily locked in the inactivated state.",
            citationPage: 1,
          },
        },
        {
          conceptKey: "ca-exocytosis",
          conceptLabel: "Ca2+-Triggered Exocytosis",
          prompt: {
            kind: "cloze",
            promptWithBlank: "Presynaptic Ca2+ binds the vesicle sensor protein {{blank}}, catalyzing SNARE complex zippering and vesicle fusion.",
            answer: "synaptotagmin",
            acceptableAliases: ["synaptotagmin-1"],
            explanation: "Synaptotagmin senses the sharp local rise in Ca2+ near active-zone channels.",
            citationPage: 2,
          },
        },
        {
          conceptKey: "nmda-ltp",
          conceptLabel: "NMDA Coincidence & LTP",
          prompt: {
            kind: "mcq",
            question: "Which two conditions must coincide for an NMDA receptor to conduct Ca2+ into a postsynaptic spine?",
            options: [
              "Glutamate binding AND postsynaptic depolarization sufficient to expel Mg2+",
              "GABA binding AND hyperpolarization below -80 mV",
              "Only high extracellular K+ concentration",
              "Voltage-gated Na+ inactivation AND Cl- influx",
            ],
            correctIndex: 0,
            explanation: "Both ligand binding (glutamate) and voltage-dependent Mg2+ expulsion are required.",
            citationPage: 4,
          },
        },
        {
          conceptKey: "epsp-summation",
          conceptLabel: "EPSP/IPSP Summation",
          prompt: {
            kind: "flashcard",
            front: "Distinguish spatial summation from temporal summation.",
            back: "Spatial summation adds simultaneous inputs from multiple different synapses; temporal summation adds rapid back-to-back inputs arriving at the same synapse before the prior EPSP decays.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "nmda-ltp",
          conceptLabel: "NMDA Coincidence & LTP",
          prompt: {
            kind: "cloze",
            promptWithBlank: "During LTP, postsynaptic Ca2+ activates CaMKII, which strengthens future EPSPs primarily by inserting additional {{blank}} receptors into the postsynaptic membrane.",
            answer: "AMPA",
            acceptableAliases: ["AMPA receptors"],
            explanation: "More AMPA receptors produce larger depolarizations for the same amount of released glutamate.",
            citationPage: 4,
          },
        },
        {
          conceptKey: "epsp-summation",
          conceptLabel: "EPSP/IPSP Summation",
          prompt: {
            kind: "mcq",
            question: "Which ion channel typically mediates fast inhibitory postsynaptic potentials (IPSPs) in the adult brain?",
            options: [
              "GABA-A receptors conducting Cl-",
              "AMPA receptors conducting Na+",
              "NMDA receptors conducting Ca2+",
              "Voltage-gated Na+ channels",
            ],
            correctIndex: 0,
            explanation: "GABA-A channels open to chloride ions, hyperpolarizing or shunting excitatory current.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "action-potential",
          conceptLabel: "Action Potential",
          prompt: {
            kind: "mini_problem",
            prompt: "What happens to the peak and falling phase of an action potential if a toxin selectively blocks delayed voltage-gated K+ channels?",
            keyResult: "Upstroke still peaks near +40 mV, but repolarization becomes dramatically prolonged.",
            solutionSteps:
              "1. Voltage-gated Na+ channels still open normally and reach +40 mV. 2. Na+ channels still inactivate, so depolarization halts. 3. Without delayed voltage-gated K+ efflux, the membrane repolarizes much more slowly through background leak channels alone.",
            citationPage: 1,
          },
        },
        {
          conceptKey: "ca-exocytosis",
          conceptLabel: "Ca2+-Triggered Exocytosis",
          prompt: {
            kind: "flashcard",
            front: "Why does botulinum toxin paralyze neuromuscular transmission even though motor neurons still fire action potentials?",
            back: "It cleaves SNARE proteins required for vesicle fusion, stopping neurotransmitter exocytosis after Ca2+ influx.",
            citationPage: 2,
          },
        },
      ],
    },
  },
  {
    slug: "virtual-memory-page-tables",
    sourceTitle:
      "Operating Systems Reference: Virtual Memory, Multi-Level Page Tables, TLBs, Copy-on-Write & Thrashing",
    chunks: [
      {
        pageNumber: 1,
        heading: "1.1 Virtual Addresses, Pages, and Address Translation",
        content:
          "Virtual memory gives every process the illusion of a private, contiguous address space starting at 0, isolating processes from one another and allowing programs larger than physical RAM. Memory is divided into fixed-size pages (typically 4 KB = 2^12 bytes). A virtual address splits into a Virtual Page Number (VPN, upper bits) and a Page Offset (lower 12 bits). Hardware translates only the VPN into a Physical Frame Number (PFN); the 12-bit offset passes through unchanged.",
      },
      {
        pageNumber: 2,
        heading: "1.2 Why Multi-Level Page Tables Beat Flat Tables",
        content:
          "A flat page table for a 48-bit virtual address space with 4 KB pages would require 2^36 entries (~512 GB per process at 8 bytes per entry), which is impossible to store in RAM. Modern x86-64 CPUs instead use a 4-level radix tree (PML4 -> PDPT -> PD -> PT), splitting the 36-bit VPN into four 9-bit indices (512 entries per 4 KB page table node). Unmapped regions of the address space simply leave upper-level entries invalid and allocate zero lower-level tables, shrinking typical process page-table overhead to a few megabytes.",
      },
      {
        pageNumber: 3,
        heading: "1.3 The TLB (Translation Lookaside Buffer) and Page Faults",
        content:
          "Walking a 4-level page table requires 4 extra memory accesses on every load or store unless cached. The CPU therefore keeps recent VPN-to-PFN translations inside a small, ultra-fast hardware cache called the TLB (Translation Lookaside Buffer). On a TLB hit (~99% of accesses due to locality), translation takes ~1 cycle. On a TLB miss, the hardware page-table walker traverses the 4-level tree. If the final Page Table Entry (PTE) has Present = 0, the CPU raises a page-fault exception into the OS kernel, which loads the page from disk (or allocates a zeroed frame), updates the PTE, and restarts the faulting instruction.",
      },
      {
        pageNumber: 4,
        heading: "1.4 Copy-on-Write fork() and Thrashing",
        content:
          "Virtual memory enables Copy-on-Write (CoW) for UNIX fork(): instead of copying gigabytes of parent RAM immediately, the OS marks shared parent/child PTEs read-only and shares the same physical frames. Only when either process writes does a protection fault trap into the kernel, which allocates a private copy of that single 4 KB page. Conversely, when active processes' combined working sets exceed physical RAM, the system spends nearly all its time evicting and reloading pages from disk, collapsing CPU utilization: a pathology called thrashing.",
      },
    ],
    bundle: {
      title: "Virtual Memory, Multi-Level Page Tables & TLB Caching",
      subtitle:
        "Condensed systems reference covering address translation, 4-level x86-64 radix trees, TLB hits vs. page faults, Copy-on-Write, and thrashing.",
      subject: "Computer Science",
      difficulty: "Intermediate",
      studyGuide: {
        overview:
          "Virtual memory is the hardware-OS contract that isolates processes, makes fork() fast, and lets programs share limited RAM safely. This reference strips out textbook filler and keeps every bit-width rule, cache trade-off, and systems exam gotcha.",
        readingTriage: [
          {
            section: "VPN vs. Offset Bit Split",
            focus: "Page size determines offset bits (4 KB = 12 bits); offset never changes during translation.",
            estMinutes: 5,
          },
          {
            section: "4-Level Page Table Math",
            focus: "Why flat tables blow up to 512 GB and how 9-bit indices fit 512 PTEs into one 4 KB frame.",
            estMinutes: 7,
          },
          {
            section: "TLB Miss vs. Page Fault (Exam Classic)",
            focus: "TLB miss is a fast cache miss (~tens of cycles); page fault is an OS trap + disk I/O (millions of cycles).",
            estMinutes: 8,
          },
          {
            section: "Copy-on-Write & Thrashing",
            focus: "How read-only PTE bits make fork() O(page tables) and why working-set overflow kills throughput.",
            estMinutes: 5,
          },
        ],
        mustKnowQuotesOrRules: [
          {
            text: "Offset bits = log2(page_size). For 4 KB pages, low 12 bits pass straight through unchanged.",
            sourceRef: "[§1] p. 1",
            whyItMatters: "First step of every address translation calculation.",
          },
          {
            text: "x86-64 48-bit VA = 9 (L4) + 9 (L3) + 9 (L2) + 9 (L1) + 12 (offset) = 48 bits.",
            sourceRef: "[§2] p. 2",
            whyItMatters: "2^9 = 512 entries * 8 bytes/entry = 4096 bytes = exactly one 4 KB page per table.",
          },
          {
            text: "A TLB miss does NOT mean a page fault. Most TLB misses find Present = 1 in RAM.",
            sourceRef: "[§3] p. 3",
            whyItMatters: "Most common systems exam confusion.",
          },
        ],
        keyConcepts: [
          {
            key: "vpn-offset",
            label: "VPN / Offset Translation",
            oneLine: "Only upper VPN bits translate to a PFN; lower log2(page size) offset bits remain untouched.",
          },
          {
            key: "multilevel-pt",
            label: "Multi-Level Radix Page Table",
            oneLine: "Allocates lower page tables only for mapped virtual regions, avoiding 512 GB flat tables.",
          },
          {
            key: "tlb-vs-fault",
            label: "TLB Miss vs. Page Fault",
            oneLine: "TLB miss walks RAM tables in hardware; page fault traps to OS kernel when Present = 0.",
          },
          {
            key: "cow-thrashing",
            label: "Copy-on-Write & Thrashing",
            oneLine: "CoW defers frame copies until write faults; thrashing occurs when working sets exceed physical RAM.",
          },
        ],
        sections: [
          {
            id: "split",
            heading: "1. Address Bit Layout: VPN + Offset",
            bodyMarkdown:
              "With 4 KB ($2^{12}$ byte) pages, the lowest 12 bits of any virtual address identify the byte offset inside the page, and the upper bits form the Virtual Page Number (VPN) [cite:0]. Translation replaces VPN with Physical Frame Number (PFN) and concatenates the original 12-bit offset unchanged.",
            takeaway: "Never alter the offset bits during virtual-to-physical translation.",
            citationIndices: [0],
          },
          {
            id: "radix",
            heading: "2. Why 4-Level Page Tables Save Gigabytes",
            bodyMarkdown:
              "A flat table for 48-bit virtual addresses with 4 KB pages needs $2^{36}$ entries (512 GB per process at 8 B/PTE) [cite:1]. Splitting the 36-bit VPN into four 9-bit levels makes every table node hold $2^9 = 512$ entries ($512 \\times 8 = 4\\text{ KB}$). Any empty branch stays unallocated, cutting typical metadata to a few MB [cite:1].",
            takeaway: "Multi-level tables trade 4 memory reads on a miss for massive space savings on sparse address spaces.",
            examTrap: "A 4-level page walk needs 4 extra memory accesses BEFORE the actual data read (5 total memory reads on a cold TLB miss).",
            citationIndices: [1],
          },
          {
            id: "tlb",
            heading: "3. TLB Hits, Misses, and OS Page Faults",
            bodyMarkdown:
              "The CPU caches recent VPN -> PFN pairs in the hardware TLB (~1 cycle on hit) [cite:2]. On a TLB miss, the MMU walks the 4-level tree in RAM. Only if a PTE has `Present = 0` (or violates read/write permissions) does the CPU raise a **page fault** into the OS kernel, which fetches the page from disk, updates the PTE, and restarts the exact instruction [cite:2].",
            takeaway: "Fast path = TLB hit (~1 ns). Slow path = TLB miss (~50 ns). Disaster path = disk page fault (~5 ms).",
            citationIndices: [2],
          },
          {
            id: "cow",
            heading: "4. Copy-on-Write fork() and Thrashing",
            bodyMarkdown:
              "On `fork()`, the OS marks shared parent and child PTEs read-only instead of copying RAM [cite:3]. Both read the same physical frames at full speed; only a write triggers a protection fault that copies that single 4 KB page. Separately, if active processes' combined working sets exceed physical RAM, constant page evictions cause **thrashing**, collapsing CPU utilization [cite:3].",
            takeaway: "CoW exploits hardware protection bits to make process creation nearly free; adding more processes during thrashing makes throughput worse, not better.",
            citationIndices: [3],
          },
        ],
      },
      interactiveLab: {
        type: "process_stepper",
        title: "Hardware + OS Address Translation Pipeline",
        subtitle: "Trace a single CPU load instruction from virtual address through TLB, 4-level page walk, and page-fault handler.",
        stages: [
          {
            id: "va-split",
            label: "1. Split Virtual Address",
            summary: "CPU takes the 48-bit virtual address and separates the 36-bit VPN from the 12-bit page offset.",
            metrics: [
              { name: "Page Size", value: "4 KB (2^12)" },
              { name: "VPN Width", value: "36 bits" },
              { name: "Offset", value: "12 bits", delta: "Unchanged" },
            ],
            citationRef: "[§1]",
          },
          {
            id: "tlb-check",
            label: "2. TLB Lookup",
            summary: "MMU checks the hardware TLB in parallel for VPN. On a hit (~99%), PFN is returned immediately.",
            metrics: [
              { name: "Hit Latency", value: "~1 cycle" },
              { name: "Hit Rate", value: "~99%", delta: "Spatial locality" },
              { name: "Extra RAM Reads", value: "0" },
            ],
            citationRef: "[§3]",
          },
          {
            id: "pt-walk",
            label: "3. 4-Level Page Walk",
            summary: "On a TLB miss, the hardware walker uses CR3 + four 9-bit VPN slices to traverse PML4 -> PDPT -> PD -> PT.",
            metrics: [
              { name: "Table Reads", value: "4 RAM lookups" },
              { name: "Entries / Level", value: "512 (9 bits)" },
              { name: "If Present = 1", value: "Fill TLB & retry" },
            ],
            citationRef: "[§2]",
          },
          {
            id: "fault",
            label: "4. OS Page-Fault Trap",
            summary: "If Present = 0 (or CoW write to read-only page), CPU traps into kernel to load/copy a 4 KB frame, update PTE, and restart the instruction.",
            metrics: [
              { name: "Control Transfer", value: "Trap to OS" },
              { name: "Disk Fault Cost", value: "~1 to 10 ms" },
              { name: "After Handler", value: "Restart instr." },
            ],
            citationRef: "[§3]",
          },
        ],
        predictChallenge: {
          prompt:
            "A CPU issues a load instruction. The VPN misses in the TLB, so the hardware walks the 4-level page table and finds Present = 1 with valid read permissions. How many total memory accesses occur (including the final data read), and does a page fault fire?",
          options: [
            "5 memory accesses (4 page-table reads + 1 data read), and NO page fault fires.",
            "1 memory access, because the TLB automatically caches the data byte too.",
            "4 memory accesses, followed by a mandatory OS page fault.",
          ],
          correctIndex: 0,
          explanation:
            "A TLB miss with Present = 1 walks the 4 table levels in RAM and then reads the target word (5 total reads), without trapping to the OS [cite:1] [cite:2].",
        },
      },
      secondaryVisual: {
        type: "comparison_matrix",
        title: "Flat vs. Multi-Level Page Table vs. TLB",
        subtitle: "Compare space overhead, lookup speed, and failure modes across virtual-memory structures.",
        subjects: [
          { id: "flat", name: "Flat Page Table", roleOrEra: "1 contiguous array" },
          { id: "multi", name: "4-Level Radix Table", roleOrEra: "x86-64 sparse tree" },
          { id: "tlb", name: "Hardware TLB", roleOrEra: "On-chip translation cache" },
        ],
        dimensions: [
          {
            dimension: "Space Per Process (48-bit VA)",
            cells: [
              { subjectId: "flat", summary: "~512 GB even for a tiny program (unusable).", citationRef: "[§2]" },
              { subjectId: "multi", summary: "A few MB; unmapped regions allocate zero child tables.", citationRef: "[§2]" },
              { subjectId: "tlb", summary: "64 to ~2,048 entries total in SRAM on the CPU core.", citationRef: "[§3]" },
            ],
            keyContrast: "Sparse radix trees cut per-process table memory by 5 orders of magnitude.",
          },
          {
            dimension: "Lookup Latency",
            cells: [
              { subjectId: "flat", summary: "1 RAM access.", citationRef: "[§2]" },
              { subjectId: "multi", summary: "4 sequential RAM accesses on a TLB miss.", citationRef: "[§3]" },
              { subjectId: "tlb", summary: "~1 CPU cycle.", citationRef: "[§3]" },
            ],
            keyContrast: "Multi-level tables are only practical at runtime because the TLB absorbs ~99% of lookups.",
          },
          {
            dimension: "Context Switch Impact",
            cells: [
              { subjectId: "flat", summary: "Swap base register.", citationRef: "[§1]" },
              { subjectId: "multi", summary: "Swap root register (CR3) to new PML4.", citationRef: "[§2]" },
              { subjectId: "tlb", summary: "Flush non-global entries (or tag entries with PCID/ASID).", citationRef: "[§3]" },
            ],
            keyContrast: "Every process keeps its own root page table, while the shared TLB must prevent stale cross-process hits.",
          },
        ],
        predictChallenge: {
          prompt: "Why does increasing page size from 4 KB to 2 MB (huge pages) often improve performance for large databases?",
          options: [
            "Each TLB entry covers 512x more memory, dramatically increasing TLB reach and cutting expensive page-table walks.",
            "Huge pages eliminate the need for virtual memory isolation.",
            "Huge pages increase the number of page-table levels from 4 to 8.",
          ],
          correctIndex: 0,
          explanation: "Larger pages expand TLB coverage per entry, slashing TLB misses on large working sets [cite:2].",
        },
      },
      problemSet: {
        instructions:
          "Commit to each systems debugging move before revealing the answer, then explain the full trace for rubric grading.",
        problems: [
          {
            id: "os-vm-1",
            title: "Debugging a Copy-on-Write Write Fault & Thrashing",
            conceptKey: "cow-thrashing",
            difficulty: "Applied",
            scenarioMarkdown:
              "A parent process using 4 GB of RAM calls `fork()` to launch a tiny worker that immediately modifies a single 4 KB counter page and then calls `exec()`. Meanwhile, another server has 16 GB RAM and runs 8 memory-hungry jobs whose combined working set is 24 GB, causing CPU usage to drop to 4% [cite:3].",
            steps: [
              {
                stepNumber: 1,
                title: "Trace the fork() + single-page write",
                leadPrompt: "Under Copy-on-Write, how much physical RAM is copied before the worker calls exec()?",
                leadOptions: [
                  "Only the single 4 KB page written by the worker (plus lightweight page-table metadata), not the full 4 GB.",
                  "All 4 GB immediately on fork(), before the worker writes anything.",
                  "Zero bytes; the worker overwrites the parent's frame directly.",
                ],
                correctOptionIndex: 0,
                leadFeedback: "Exactly: read-only shared PTEs defer copying until an actual write fault hits a specific 4 KB page.",
                revealedDerivation:
                  "On `fork()`, the OS shares all parent frames and clears the writable bit in both processes' PTEs [cite:3]. Writing the counter page triggers a protection fault; the kernel allocates one fresh 4 KB frame, copies 4 KB, marks it writable, and restarts the store.",
              },
              {
                stepNumber: 2,
                title: "Diagnose the 4% CPU utilization server",
                leadPrompt: "What explains the 4% CPU utilization when working sets (24 GB) exceed RAM (16 GB)?",
                leadOptions: [
                  "Thrashing: processes constantly page-fault and block on disk I/O while evicting pages needed moments later.",
                  "The CPU clock throttled because TLB hits were too fast.",
                  "Copy-on-Write locked all 16 GB permanently read-only.",
                ],
                correctOptionIndex: 0,
                leadFeedback: "Classic thrashing signature: low CPU utilization paired with saturated disk paging.",
                revealedDerivation:
                  "When combined working sets exceed physical RAM, every evicted page is quickly needed again, triggering continuous disk page faults so the CPU sits idle waiting on I/O [cite:3]. Reducing concurrency (suspending jobs) or adding RAM fixes it.",
              },
            ],
            synthesisPrompt:
              "Explain in 4 sentences how hardware PTE permission bits enable Copy-on-Write fork(), and why adding even one more worker process to a thrashing server makes overall throughput worse.",
            modelAnswer:
              "During fork(), the OS avoids copying the parent's 4 GB address space by mapping both parent and child page tables to the same physical frames and clearing the writable permission bit in their PTEs. When the child writes to its counter page, the MMU triggers a protection fault into the kernel, which allocates and copies only that single 4 KB page before restarting the instruction. On the second server, because the 24 GB working set already exceeds 16 GB of RAM, the system is thrashing and spending nearly all its time swapping pages to and from disk. Adding another worker shrinks each process's resident frame share further, multiplying page-fault rates and driving useful CPU throughput even lower.",
            rubricCriteria: [
              { criterion: "Explains read-only PTE marking on fork() and single-page copy on write protection fault", points: 5 },
              { criterion: "Identifies working-set overflow as thrashing and explains why extra processes worsen throughput", points: 5 },
            ],
          },
        ],
      },
      audioBriefing: {
        title: "Virtual Memory in 3 Minutes: TLB Misses, Page Faults & CoW",
        durationLabel: "3 min seminar",
        summary: "Alex and Sam walk through how 4-level page tables avoid blowing up RAM and why fork() does not copy gigabytes of memory.",
        turns: [
          {
            speaker: "Alex",
            text: "Okay, I always trip over this on OS exams: if a 4-level page table takes four RAM lookups just to translate one address, why isn't every program five times slower?",
            citationRef: "[§3]",
          },
          {
            speaker: "Sam",
            text: "Because of the TLB. The Translation Lookaside Buffer sits right on the CPU core and caches recent virtual-to-physical mappings. Thanks to locality, roughly 99 percent of translations hit the TLB in a single cycle.",
            citationRef: "[§3]",
          },
          {
            speaker: "Alex",
            text: "And when you DO miss the TLB, that's a page fault, right?",
            citationRef: "[§3]",
          },
          {
            speaker: "Sam",
            text: "Careful! That is the number one systems exam trap. A TLB miss just means the hardware walks the 4-level table in RAM. As long as the Present bit is 1, there is NO page fault and the OS never even wakes up.",
            citationRef: "[§3]",
          },
          {
            speaker: "Alex",
            text: "Aha! So a page fault only fires when Present is 0, or when you violate a permission bit like writing to a read-only page?",
            citationRef: "[§3]",
          },
          {
            speaker: "Sam",
            text: "Spot on. And that exact permission-fault trick is what powers Copy-on-Write fork. Instead of copying four gigabytes when a process forks, the OS marks the shared pages read-only and copies a single 4 KB page only if someone actually writes to it.",
            citationRef: "[§4]",
          },
          {
            speaker: "Alex",
            text: "That is so clean. And what about thrashing, why does CPU usage drop to almost zero when RAM fills up?",
            citationRef: "[§4]",
          },
          {
            speaker: "Sam",
            text: "Because once active working sets outgrow physical RAM, every process keeps evicting pages that another process needs two milliseconds later. The CPU ends up sitting idle waiting on disk page faults.",
            citationRef: "[§4]",
          },
        ],
      },
      reviewItems: [
        {
          conceptKey: "vpn-offset",
          conceptLabel: "VPN / Offset Translation",
          prompt: {
            kind: "flashcard",
            front: "In a system with 4 KB pages, how many bits make up the page offset, and how does translation change them?",
            back: "12 bits (since 2^12 = 4096 bytes). Address translation never changes the offset bits; it only translates the upper VPN bits into a PFN.",
            citationPage: 1,
          },
        },
        {
          conceptKey: "multilevel-pt",
          conceptLabel: "Multi-Level Page Tables",
          prompt: {
            kind: "cloze",
            promptWithBlank: "Each x86-64 page-table level uses 9 index bits because 2^9 = 512 entries times 8 bytes equals {{blank}} bytes, fitting neatly into one page frame.",
            answer: "4096",
            acceptableAliases: ["4 KB", "4KB", "4,096"],
            explanation: "Fitting each radix-tree node into exactly one 4 KB frame eliminates external fragmentation.",
            citationPage: 2,
          },
        },
        {
          conceptKey: "tlb-vs-fault",
          conceptLabel: "TLB Miss vs. Page Fault",
          prompt: {
            kind: "mcq",
            question: "Which statement accurately compares a TLB miss and a page fault?",
            options: [
              "A TLB miss walks the page table in RAM (often finding Present = 1); a page fault traps to the OS when Present = 0 or permissions fail.",
              "Every TLB miss forces the OS to read a page from disk.",
              "A page fault happens before the CPU checks the TLB.",
              "Both take roughly 1 CPU cycle.",
            ],
            correctIndex: 0,
            explanation: "Most TLB misses resolve cleanly in hardware without ever invoking the OS page-fault handler.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "cow-thrashing",
          conceptLabel: "Copy-on-Write & Thrashing",
          prompt: {
            kind: "flashcard",
            front: "How does Copy-on-Write make UNIX fork() fast?",
            back: "Parent and child share the same physical frames marked read-only in their PTEs; a frame is copied privately only when either process triggers a write protection fault on that page.",
            citationPage: 4,
          },
        },
        {
          conceptKey: "cow-thrashing",
          conceptLabel: "Copy-on-Write & Thrashing",
          prompt: {
            kind: "mcq",
            question: "A server is thrashing with 5% CPU utilization and 100% disk I/O. What is the right immediate fix?",
            options: [
              "Reduce the number of concurrently running processes (or add physical RAM) so active working sets fit in memory.",
              "Launch additional worker processes to push CPU utilization higher.",
              "Disable the TLB to save power.",
              "Replace multi-level page tables with a flat 512 GB table.",
            ],
            correctIndex: 0,
            explanation: "Thrashing happens when combined working sets exceed RAM; reducing active concurrency restores locality.",
            citationPage: 4,
          },
        },
        {
          conceptKey: "multilevel-pt",
          conceptLabel: "Multi-Level Page Tables",
          prompt: {
            kind: "mini_problem",
            prompt: "Calculate the size of a flat page table for a 48-bit virtual address space with 4 KB pages and 8-byte PTEs.",
            keyResult: "512 GB per process (2^36 entries * 8 bytes)",
            solutionSteps:
              "1. Page offset = 12 bits -> VPN = 48 - 12 = 36 bits. 2. Number of entries = 2^36. 3. Table size = 2^36 * 2^3 bytes = 2^39 bytes = 512 GB.",
            citationPage: 2,
          },
        },
        {
          conceptKey: "tlb-vs-fault",
          conceptLabel: "TLB Miss vs. Page Fault",
          prompt: {
            kind: "cloze",
            promptWithBlank: "After the OS page-fault handler loads the missing page from disk and sets Present = 1, the CPU {{blank}} the instruction that caused the fault.",
            answer: "restarts",
            acceptableAliases: ["re-executes", "retries", "repeats"],
            explanation: "Page faults are transparent to user programs because the faulting instruction is re-executed cleanly.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "vpn-offset",
          conceptLabel: "VPN / Offset Translation",
          prompt: {
            kind: "flashcard",
            front: "Why does every process keep its own root page table (loaded into CR3 on x86-64)?",
            back: "So identical virtual addresses (like 0x400000) in two different processes map to separate physical frames, enforcing memory isolation.",
            citationPage: 1,
          },
        },
      ],
    },
  },
  {
    slug: "micro-equilibrium-taxes",
    sourceTitle:
      "CORE Economics (CC-BY-NC-ND): Supply, Demand, Price-Taking Markets, and Tax Incidence",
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
        "See how excise taxes, elasticity splits, and binding price ceilings reshape surplus with an interactive graph, worked problems, and audio seminar.",
      subject: "Economics",
      difficulty: "Foundations",
      studyGuide: {
        overview:
          "Competitive markets coordinate buyers and sellers through prices. This guide connects linear equilibrium equations directly to visual welfare areas (Consumer Surplus, Producer Surplus, Tax Revenue, and Deadweight Loss) so you can predict policy incidence before touching the algebra.",
        readingTriage: [
          {
            section: "Competitive Clearing & Surplus",
            focus: "Where WTP meets MC, total gains from trade peak.",
            estMinutes: 5,
          },
          {
            section: "Tax Wedge & Elasticity Split",
            focus: "Why who mails the tax check does not matter; the less elastic side pays more.",
            estMinutes: 7,
          },
          {
            section: "Quadratic Deadweight Loss",
            focus: "Doubling a tax rate quadruples efficiency loss (scales with t^2).",
            estMinutes: 6,
          },
          {
            section: "Binding Price Ceilings",
            focus: "Short-side rule: traded quantity shrinks to Q_S(P_cap), creating shortages.",
            estMinutes: 5,
          },
        ],
        mustKnowQuotesOrRules: [
          {
            text: "Statutory placement is irrelevant: buyer share of an excise tax equals b / (b + d), the steeper side pays more.",
            sourceRef: "[§2] p. 2",
            whyItMatters: "Instant answer to almost any policy incidence question.",
          },
          {
            text: "DWL = 0.5 * t * (Q* - Q_t) = t^2 / (2(b + d)): doubling a tax quadruples deadweight loss.",
            sourceRef: "[§3] p. 3",
            whyItMatters: "Explains why broad, low tax rates distort markets far less than narrow, high rates.",
          },
        ],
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
              "When buyers and sellers act as price takers, inverse demand $P_D(Q) = a - bQ$ ranks marginal willingness to pay while inverse supply $P_S(Q) = c + dQ$ ranks marginal cost [cite:0]. Setting $P_D(Q^*) = P_S(Q^*)$ yields:\n\n$$Q^* = \\frac{a - c}{b + d}, \\qquad P^* = a - bQ^*$$\n\nConsumer Surplus is the triangle between the demand curve and $P^*$, while Producer Surplus is the triangle between $P^*$ and the supply curve.",
            takeaway: "Every unit up to Q* creates positive net value (WTP > MC); any unit beyond Q* destroys value (MC > WTP).",
            citationIndices: [0],
          },
          {
            id: "tax-wedge",
            heading: "Why Statutory Incidence Does Not Matter",
            bodyMarkdown:
              "Imposing an excise tax $t$ per unit inserts a vertical wedge $P_B - P_S = t$ between the buyer's gross price and the seller's net receipts [cite:1]. Solving $a - bQ_t - (c + dQ_t) = t$ gives:\n\n$$Q_t = \\frac{a - c - t}{b + d}, \\qquad \\Delta P_B = t\\cdot\\frac{b}{b+d}, \\qquad \\Delta P_S = -t\\cdot\\frac{d}{b+d}$$\n\nNotice that $b/(b+d)$ grows larger when demand is steeper (less elastic) relative to supply [cite:2].",
            takeaway: "Relative inelasticity, not legal assignment, determines who actually pays a tax.",
            examTrap: "Even if the law says sellers must mail 100% of the tax to the government, buyers still bear the larger share whenever demand is more inelastic than supply.",
            citationIndices: [1, 2],
          },
          {
            id: "dwl-scaling",
            heading: "Deadweight Loss Scales Quadratically with Tax Size",
            bodyMarkdown:
              "Government collects revenue $R = t \\cdot Q_t$, which is a transfer rather than a social loss. The true efficiency loss is the triangle of unrealized trades between $Q_t$ and $Q^*$ [cite:2]:\n\n$$\\text{DWL} = \\frac{1}{2}\\,t\\,(Q^* - Q_t) = \\frac{t^2}{2(b+d)}$$\n\nBecause both height ($t$) and base ($\\Delta Q = t/(b+d)$) double when you double $t$, **deadweight loss quadruples**.",
            takeaway: "Doubling an excise tax multiplies deadweight loss by 4x.",
            citationIndices: [2],
          },
          {
            id: "ceilings",
            heading: "Binding Price Ceilings and the Short-Side Rule",
            bodyMarkdown:
              "A legal price ceiling $P_{\\text{cap}} < P^*$ prevents price from rising to clear excess demand [cite:3]. Quantity traded shrinks to the short side, $Q = Q_S(P_{\\text{cap}})$, leaving a chronic shortage $Q_D(P_{\\text{cap}}) - Q_S(P_{\\text{cap}})$.",
            takeaway: "Under any binding price control, traded quantity shrinks to the smaller of Q_D and Q_S.",
            citationIndices: [3],
          },
        ],
      },
      interactiveLab: {
        type: "supply_demand_equilibrium",
        title: "Market Equilibrium, Tax Wedge & Surplus Graph",
        subtitle: "Drag the excise tax, demand/supply shifts, or toggle a binding price ceiling to see welfare areas update live.",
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
            "Starting at $P_D = 100 - 1.5Q$ and $P_S = 10 + 1.0Q$, if the government raises the per-unit tax from $15 to $30 (2x), what happens to Deadweight Loss?",
          options: [
            "It doubles (2x) from $45 to $90.",
            "It quadruples (4x) from $45 to $180.",
            "It stays constant because demand slope did not change.",
          ],
          correctIndex: 1,
          explanation:
            "Because $\\text{DWL} = \\frac{t^2}{2(b+d)} = \\frac{t^2}{5}$, raising $t$ from $15 to $30 multiplies DWL by $2^2 = 4$ (from $45 to $180).",
        },
        insightNotes: [
          "Buyer share of this tax is b/(b+d) = 1.5/2.5 = 60%, because demand is steeper than supply.",
          "Toggle the Price Ceiling to compare tax revenue transfers against shortages under a price cap.",
        ],
      },
      problemSet: {
        instructions:
          "Pick your reasoning step before revealing each derivation, then write a concise conclusion for rubric grading.",
        problems: [
          {
            id: "micro-tax-1",
            title: "Ride-Share Excise Tax & Welfare Split",
            conceptKey: "tax-incidence",
            difficulty: "Applied",
            scenarioMarkdown:
              "A city ride-share market has linear inverse demand $P_D(Q) = 100 - 1.5Q$ and inverse supply $P_S(Q) = 10 + 1.0Q$, where $Q$ is thousands of rides per day [cite:0]. The city enacts a \\$15 per-ride tax remitted legally by drivers [cite:1].",
            steps: [
              {
                stepNumber: 1,
                title: "Set up the post-tax wedge condition",
                leadPrompt: "What is the cleanest equilibrium equation to solve for post-tax quantity $Q_t$?",
                leadOptions: [
                  "Set $P_D(Q_t) - P_S(Q_t) = 15$ so buyer price sits $15 above seller net receipts",
                  "Set $P_D(Q_t) = P_S(Q_t) - 15$ so buyers pay $15 less",
                  "Keep $Q_t = Q^* = 36$ and add $15 to $P^*$",
                ],
                correctOptionIndex: 0,
                leadFeedback: "Right: any per-unit tax opens a vertical wedge of height t between P_B and P_S.",
                revealedDerivation:
                  "Before tax: $100 - 1.5Q^* = 10 + Q^* \\Rightarrow 2.5Q^* = 90 \\Rightarrow Q^* = 36$, $P^* = \\$46$ [cite:0]. With $t = 15$: $(100 - 1.5Q_t) - (10 + Q_t) = 15 \\Rightarrow 2.5Q_t = 75 \\Rightarrow Q_t = 30$ [cite:1].",
              },
              {
                stepNumber: 2,
                title: "Compute economic incidence split",
                leadPrompt: "Even though drivers mail the check, who bears the larger economic burden?",
                leadOptions: [
                  "Riders (buyers), paying $9 more while drivers lose $6 per ride",
                  "Drivers (sellers), paying 100% because they legally remit the tax",
                  "Split 50/50 at $7.50 each",
                ],
                correctOptionIndex: 0,
                leadFeedback: "Exact: demand slope (1.5) > supply slope (1.0), so buyers absorb 60% of the tax.",
                revealedDerivation:
                  "At $Q_t = 30$: $P_B = 100 - 1.5(30) = \\$55$ ($+\\$9$ above $P^*$) and $P_S = 10 + 30 = \\$40$ ($-\\$6$ below $P^*$) [cite:2]. Notice $9/15 = 1.5/2.5 = 60\\%$.",
              },
            ],
            synthesisPrompt:
              "Calculate Deadweight Loss at t = $15, then explain in 2 to 3 sentences why doubling the tax to $30 is dramatically more distortionary per dollar of revenue raised.",
            modelAnswer:
              "At t = $15, quantity falls by 6 thousand rides (from 36 to 30), giving DWL = 0.5 * 15 * 6 = $45 thousand per day (while tax revenue is 15 * 30 = $450 thousand). Doubling the tax to $30 doubles both the wedge height and the drop in quantity (to 12 thousand rides), quadrupling DWL to $180 thousand while revenue rises only modestly to $720 thousand because the tax base shrinks.",
            rubricCriteria: [
              { criterion: "Correctly computes DWL = $45k at t = $15", points: 4 },
              { criterion: "Shows DWL quadruples to $180k at t = $30 via quadratic scaling", points: 4 },
              { criterion: "Explains shrinking tax base vs. rising marginal distortion", points: 2 },
            ],
          },
        ],
      },
      audioBriefing: {
        title: "Who Really Pays a Tax? Incidence & the 4x Rule",
        durationLabel: "2 min seminar",
        summary: "Alex and Sam unpack why legal tax placement is an illusion and why doubling a tax rate quadruples deadweight loss.",
        turns: [
          {
            speaker: "Alex",
            text: "Okay, if a city passes a fifteen-dollar tax on ride-share drivers, doesn't that mean drivers pay it?",
            citationRef: "[§2]",
          },
          {
            speaker: "Sam",
            text: "Only on paper. In the market, the tax opens a fifteen-dollar wedge between what riders pay and what drivers keep. Whichever side has fewer alternatives, the steeper curve, absorbs the bigger share.",
            citationRef: "[§2]",
          },
          {
            speaker: "Alex",
            text: "So if riders really need that ride to the airport and demand is steep, riders end up paying most of a driver tax.",
            citationRef: "[§3]",
          },
          {
            speaker: "Sam",
            text: "Exactly. In our numbers, riders pay nine dollars more and drivers lose six, regardless of who writes the check to City Hall.",
            citationRef: "[§3]",
          },
          {
            speaker: "Alex",
            text: "And why does deadweight loss jump four times when the tax only doubles?",
            citationRef: "[§3]",
          },
          {
            speaker: "Sam",
            text: "Picture a triangle. Doubling the tax makes the triangle twice as tall AND pushes twice as many trades out of the market, making it twice as wide. Two times two equals four times the lost surplus.",
            citationRef: "[§3]",
          },
        ],
      },
      reviewItems: [
        {
          conceptKey: "tax-incidence",
          conceptLabel: "Economic Tax Incidence",
          prompt: {
            kind: "flashcard",
            front: "When does the buyer bear more than 50% of a per-unit excise tax?",
            back: "Whenever demand is steeper (more price-inelastic) than supply, regardless of whether buyers or sellers legally remit the tax.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "deadweight-loss",
          conceptLabel: "Quadratic Deadweight Loss",
          prompt: {
            kind: "cloze",
            promptWithBlank: "If a government triples a linear-market excise tax from $5 to $15, deadweight loss increases by a factor of {{blank}}.",
            answer: "9",
            acceptableAliases: ["9x", "nine"],
            explanation: "DWL scales with t^2, so tripling t multiplies DWL by 3^2 = 9.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "price-ceiling",
          conceptLabel: "Binding Price Ceilings",
          prompt: {
            kind: "mcq",
            question: "Under a binding price ceiling P_cap < P*, what determines the actual quantity traded?",
            options: [
              "Quantity supplied at P_cap (the short side of the market)",
              "Quantity demanded at P_cap",
              "The average of Q_D and Q_S",
              "The original competitive equilibrium Q*",
            ],
            correctIndex: 0,
            explanation: "Voluntary trade cannot exceed what sellers are willing to supply at the capped price.",
            citationPage: 4,
          },
        },
        {
          conceptKey: "market-clearing",
          conceptLabel: "Competitive Equilibrium",
          prompt: {
            kind: "flashcard",
            front: "Why does competitive equilibrium (Q*, P*) maximize total surplus in the absence of externalities?",
            back: "Every unit up to Q* has buyer willingness to pay above seller marginal cost, and no unit past Q* (where MC > WTP) is produced.",
            citationPage: 1,
          },
        },
        {
          conceptKey: "deadweight-loss",
          conceptLabel: "Quadratic Deadweight Loss",
          prompt: {
            kind: "mcq",
            question: "Why is government tax revenue (t * Q_t) NOT counted as part of Deadweight Loss?",
            options: [
              "Because it is a transfer from buyers and sellers to the public treasury, whereas DWL is surplus destroyed by unmade trades.",
              "Because tax revenue is always zero in competitive markets.",
              "Because sellers immediately refund tax revenue to buyers.",
              "Because tax revenue only applies under price ceilings.",
            ],
            correctIndex: 0,
            explanation: "DWL measures the mutually beneficial trades between Q_t and Q* that vanish entirely.",
            citationPage: 3,
          },
        },
        {
          conceptKey: "tax-incidence",
          conceptLabel: "Economic Tax Incidence",
          prompt: {
            kind: "mini_problem",
            prompt: "For demand P = 100 - 1.5Q and supply P = 10 + 1.0Q with a $15 excise tax, find the buyer share percentage.",
            keyResult: "60% ($9 of the $15 tax)",
            solutionSteps: "Buyer share = b / (b + d) = 1.5 / (1.5 + 1.0) = 0.60 = 60%, so buyer price rises by 0.60 * $15 = $9.",
            citationPage: 3,
          },
        },
      ],
    },
  },
];

const DEMOTE_OLD_MATH_SLUGS = ["strategic-game-theory", "optimization-ml-landscapes"];

async function seed() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  const sql = postgres(url, { ssl: "require", max: 2 });
  const db = drizzle(sql, { schema });

  try {
    // Demote old math-only flagship slugs to public non-flagship so direct links still work
    await db
      .update(schema.packs)
      .set({ isFlagship: false, isPublic: true })
      .where(inArray(schema.packs.slug, DEMOTE_OLD_MATH_SLUGS));

    for (const def of FLAGSHIP_PACKS) {
      const existing = await db
        .select({ id: schema.packs.id, sourceId: schema.packs.sourceId })
        .from(schema.packs)
        .where(eq(schema.packs.slug, def.slug))
        .limit(1);

      if (existing[0]) {
        await db.delete(schema.packs).where(eq(schema.packs.id, existing[0].id));
        if (existing[0].sourceId) {
          await db.delete(schema.sources).where(eq(schema.sources.id, existing[0].sourceId));
        }
      }

      const rawText = def.chunks.map((c) => `# ${c.heading}\n\n${c.content}`).join("\n\n");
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
            hasAudio: Boolean(def.bundle.audioBriefing),
          },
        })
        .returning();

      if (!pack) throw new Error(`Could not seed pack ${def.slug}`);

      const chunkIds = insertedChunks.map((c) => c.id);
      const artifactRows: Array<{
        packId: string;
        kind: string;
        title: string;
        orderIndex: number;
        contentJson: unknown;
        sourceChunkIds: string[];
      }> = [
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
          title: "Practice Exam & Rubric",
          orderIndex: 2,
          contentJson: def.bundle.problemSet,
          sourceChunkIds: chunkIds,
        },
      ];

      if (def.bundle.secondaryVisual) {
        artifactRows.push({
          packId: pack.id,
          kind: "interactive_lab",
          title: def.bundle.secondaryVisual.title,
          orderIndex: 3,
          contentJson: def.bundle.secondaryVisual,
          sourceChunkIds: chunkIds,
        });
      }

      if (def.bundle.audioBriefing) {
        artifactRows.push({
          packId: pack.id,
          kind: "audio_briefing",
          title: def.bundle.audioBriefing.title,
          orderIndex: 4,
          contentJson: def.bundle.audioBriefing,
          sourceChunkIds: chunkIds,
        });
      }

      await db.insert(schema.artifacts).values(artifactRows);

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
        `Seeded example study kit: ${def.slug} (${def.bundle.subject} | ${insertedChunks.length} chunks, ${artifactRows.length} artifacts, ${def.bundle.reviewItems.length} cards)`,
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
