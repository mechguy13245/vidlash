import type { ReferenceLesson } from "./types";
import { parallelogram } from "./parallelogram";

export const practical: ReferenceLesson[] = [
  {
    subjects: "spreadsheet spreadsheets sort sorting alphabetize column",
    title: "Sort names and keep their shifts",
    questions: [
      "How can I sort spreadsheet rows without mixing up the columns?",
      "How do I put a volunteer schedule in alphabetical order in Google Sheets?",
    ],
    sources: [
      "https://support.google.com/docs/answer/3540681?hl=en",
      "https://support.microsoft.com/en-us/excel/sort-data-in-a-range-or-table-in-excel",
    ],
    scenes: [
      [
        "Remember one pair",
        "Mina works Friday. Dev works Monday. Sorting names alone might swap their shifts.",
        "Each volunteer has a name and a shift. Mina works Friday and Dev works Monday. Sorting names alone could mix up their shifts.",
        "compare|Mina|Friday|Dev|Monday",
      ],
      [
        "Select the whole list",
        "In Google Sheets, select both columns, including the headings and every volunteer.",
        "Open Google Sheets on a computer. Drag from the Name heading to the last shift. Include every column that belongs to each volunteer.",
        "core|Selected range|Column headings|All records",
      ],
      [
        "Open the sort menu",
        "Open Data, then Sort range, then Advanced range sorting options.",
        "Open the Data menu. Choose Sort range, then Advanced range sorting options. This lets you specify how the selected rows should move.",
        "flow|Data|Sort range|Advanced options",
      ],
      [
        "Keep headings on top",
        "Check Data has header row so the headings stay at the top.",
        "Check the box labeled Data has header row. Now the words Name and Shift stay above the volunteer records during the sort.",
        "core|Header row|Name|Shift",
      ],
      [
        "Choose the order",
        "Choose Name, select A to Z, and click Sort.",
        "Choose Name as the column that sets the order. Select A to Z and click Sort. Each selected row moves together.",
        "flow|Name|A to Z|Sort",
      ],
      [
        "Check the pairings",
        "Dev comes first with Monday. Mina should still have Friday beside her.",
        "Read across the first row. Dev should have Monday beside his name. Check that Mina still has Friday. If either pair changed, undo the sort.",
        "compare|Dev|Monday|Mina|Friday",
      ],
    ],
  },
  {
    subjects: "fold foldable folding folds creases crease panels",
    title: "Fold a sheet into four equal panels",
    questions: [
      "How can I fold paper into four matching panels?",
      "How do I make evenly spaced parallel creases?",
    ],
    sources: [
      "https://www.terc.edu/empower/wp-content/uploads/sites/32/2023/01/new_UB_Lesson6Sample_EqualMeasures.pdf#page=7",
      "https://xrtpub.harvard.edu/origami/",
    ],
    scenes: [
      [
        "Set up the paper",
        "Lay a rectangular sheet sideways, with its long edges across the top and bottom.",
        "Imagine making a little picture book with four panels in a row. Lay a rectangular sheet flat with a long edge facing you.",
        "core|Rectangle|Long top edge|Short side edges",
      ],
      [
        "Match the short edges",
        "Bring the left edge to the right edge. Match the corners and crease.",
        "Bring the left short edge over to the right short edge. Line up both pairs of corners, then press the fold flat with your finger.",
        "flow|Match short edges|Check corners|Press the fold",
      ],
      [
        "Keep it folded",
        "Leave the paper folded. The crease on the left divides the sheet in half.",
        "Keep the paper folded and facing the same way. Feel the folded edge on your left and the two loose edges on your right.",
        "compare|Left side|Folded edge|Right side|Loose edges",
      ],
      [
        "Halve both layers",
        "Bring that folded edge to the loose edges on the right. Press firmly.",
        "Lift the folded edge on the left. Bring it across to meet the loose edges on the right. Press a new crease through both layers.",
        "flow|Folded edge|Meet loose edges|Crease both layers",
      ],
      [
        "Open and check",
        "Unfold everything. Three parallel creases outline four equal strips. Each covers one quarter.",
        "Open the sheet flat. Trace the three parallel creases from top to bottom. They divide the paper into four equally wide panels because you halved both halves.",
        "flow|2 folds|3 parallel creases|4 equal panels",
      ],
    ],
  },
  {
    subjects: "chart bars graph axis axes",
    title: "Draw a bar chart of seedlings",
    questions: ["How do I draw a bar chart by hand?", "How should I label and space the bars on a graph?"],
    sources: [
      "https://www150.statcan.gc.ca/n1/edu/power-pouvoir/ch9/bargraph-diagrammeabarres/5214818-eng.htm",
      "https://service-manual.ons.gov.uk/data-visualisation/chart-types/bar-charts",
    ],
    scenes: [
      [
        "Start with counts",
        "Seven pea seeds sprouted and four beans sprouted. Which group grew more seedlings?",
        "You planted peas and beans. Seven pea seeds sprouted, and four bean seeds sprouted. Draw a bar chart to compare those counts at a glance.",
        "compare|Peas|7 seedlings|Beans|4 seedlings",
      ],
      [
        "Name the chart",
        "Title your chart Seeds That Sprouted. Label the bottom Peas and Beans.",
        "Write Seeds That Sprouted above your graph paper. Draw a horizontal line, then write Peas and Beans beneath it, leaving room for two bars.",
        "core|Seeds that sprouted|Peas|Beans",
      ],
      [
        "Build the scale",
        "Label the vertical axis Seedlings. Start at zero. Each square counts as one.",
        "Draw a vertical line at the left and label it Seedlings. Start at zero on the bottom line. Mark every square up to eight in ones.",
        "flow|Start at 0|1 per square|Stop at 8",
      ],
      [
        "Draw from zero",
        "Draw equally wide bars from zero, seven squares for peas and four for beans.",
        "Start each bar on the zero line. Draw the pea bar seven squares tall and the bean bar four squares tall. Keep both bars equally wide.",
        "compare|Peas|7 squares tall|Beans|4 squares tall",
      ],
      [
        "Read the difference",
        "Leave space between bars. The taller bar shows three more pea seedlings.",
        "Check that a gap separates the bars. Count the squares between their tops. The pea bar reaches three squares higher, so three more pea seedlings sprouted.",
        "flow|7 minus 4|3 squares|3 more peas",
      ],
    ],
  },
  {
    subjects: "ruler rulers centimeter centimeters centimetre centimetres millimeters",
    title: "Measure without a zero mark",
    questions: [
      "Can I still measure with a broken ruler?",
      "How do I find length when the zero mark is missing?",
    ],
    sources: [
      "https://crdg.hawaii.edu/developing-teacher-expertise-mathematics/modules/facilitator-resources/facilitator-geometric-measurement-resources/Session1/resources/s01_slides_1-per-page-2.pdf#page=30",
      "https://www.georgiastandards.org/Georgia-Standards/Frameworks/2nd-Math-Unit-3.pdf#page=27",
    ],
    scenes: [
      [
        "Find an intact section",
        "Your ruler's zero has worn away. Find a stretch of clear centimeter marks.",
        "The zero on your ruler has rubbed off. Can you still measure a ribbon? Look for a section with clear, evenly spaced centimeter marks.",
        "core|Usable ruler|Clear numbers|Even spacing",
      ],
      [
        "Choose a start",
        "Lay the ribbon straight. Align its left end with the three centimeter mark.",
        "Lay the ribbon flat alongside the ruler. Put its left end exactly at the mark labeled three centimeters. Write down that starting number.",
        "flow|Straight ribbon|Left end|Start at 3 cm",
      ],
      [
        "Read the other end",
        "The right end reaches eleven centimeters. That number tells you where it ends.",
        "Look straight down at the other end. Suppose it lines up with eleven centimeters. You now know the positions of both ends of the ribbon.",
        "compare|Left end|3 cm|Right end|11 cm",
      ],
      [
        "Count the spaces",
        "Subtract three from eleven. The ribbon spans eight centimeter spaces, so it's eight centimeters long.",
        "From three to four is one centimeter. Count the spaces all the way to eleven, or subtract three from eleven. Either way, the length is eight centimeters.",
        "flow|11 cm minus 3 cm|8 spaces|8 cm long",
      ],
      [
        "Slide and check",
        "Slide the ribbon to start at five. Thirteen minus five still gives eight.",
        "Slide the ribbon so its left end sits at five. Its right end now reaches thirteen. Thirteen minus five gives the same length, eight centimeters.",
        "compare|First position|11 − 3 = 8 cm|New position|13 − 5 = 8 cm",
      ],
    ],
  },
  parallelogram,
];
