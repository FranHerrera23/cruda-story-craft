/* eslint-disable */
// @ts-nocheck
import { brotliDecompressSync } from 'node:zlib';
import { crmAsOf, salesAsOf, salesItems } from './m2d-sales-directory';
// M2Develop review library. Draft copy and Drive IDs stay in deployment configuration.
const STRATEGY_PDF = "https://drive.google.com/file/d/1tJDbxw2zzMUZQbjRkDLvYfeQRzCQNG_V/view";
const IG_FOLDER = "https://drive.google.com/drive/folders/1kBa9RjNErZB7mWZ-UmRA_fuR9HOWWXtJ";
const CAPTIONS = "https://drive.google.com/file/d/1hXUErB_aQeGCZV9tP0EDf8k_0-MUGVYs/view";
const HULL_DOC = "https://docs.google.com/document/d/1xCqW1jSI1VBKX9ShYGUJIXKf0kfjCc6E2x-WvC6KOS8/edit";
const CAROUSELS = "https://drive.google.com/drive/u/0/folders/11DVJ8tmZWNaZ_LM97w65k0hUi-7xFtJU";
const RYAN_LI = "https://www.linkedin.com/in/ryanaltman/recent-activity/all/";

const ARTICLE_DRAFTS = [
  ["B01", "Can you change the interior of a yacht before making it yours?"],
  ["B02", "Choosing between yacht styling, an interior refresh, and a refit"],
  ["B03", "When to involve an interior designer in a new yacht build"],
  ["B04", "What belongs in a yacht interior design budget"],
  ["B05", "How to choose a yacht interior designer for the work you need"],
  ["B06", "How a yacht interior partner can support a broker beyond the sale"],
  ["B07", "What yacht interior procurement involves after a selection is approved"],
  ["B08", "Planning a yacht interior project with the captain"],
  ["M01", "How to compare yacht interiors after a boat show"],
  ["M02", "Preparing a yacht interior for a private viewing or event"],
  ["M03", "How to brief a yacht interior designer around the way you live"],
  ["M04", "What a yacht interior rendering can tell you before work begins"],
] as const;

function articleReviewItems() {
  let driveIds: Record<string, unknown>;
  try {
    driveIds = JSON.parse(process.env.M2D_ARTICLE_REVIEW_DRIVE_IDS || "{}");
  } catch {
    return [];
  }
  return ARTICLE_DRAFTS.flatMap(([code, title]) => {
    const driveId = driveIds?.[code];
    if (typeof driveId !== "string" || !/^[\w-]{20,}$/.test(driveId)) return [];
    const series = code.startsWith("B") ? "Build" : "Monthly · Oct 20 to Nov 20";
    return [{
      id: code === "B06" ? "brokers" : `article-${code.toLowerCase()}`,
      channel: "Website",
      kind: "Article",
      series,
      title,
      owner: "Ryan",
      status: "Needs approval",
      version: 1,
      excerpt: "Open the Word draft to read the full article. Approve the draft or request changes here.",
      why: "First editorial draft for your review.",
      assets: [{ label: "Read the Word draft", href: `https://drive.google.com/file/d/${driveId}/view` }],
    }];
  });
}

function reviewLibrary() {
  try {
    const library = JSON.parse(process.env.M2D_REVIEW_LIBRARY || "{}");
    if (!Array.isArray(library.articles) || library.articles.length !== 12 || !Array.isArray(library.carousels) || library.carousels.length !== 14) return null;
    if (!library.articles.every((a: any) => /^[BM]0[1-8]$/.test(a.code) && /^[\w-]{20,}$/.test(a.articleDriveId) && typeof a.linkedin === "string" && typeof a.x === "string")) return null;
    if (!library.carousels.every((a: any) => /^[\w-]{20,}$/.test(a.driveId))) return null;
    // Later review packages keep new manuscripts and their decisions separate from earlier versions.
    let revisions;
    try {
      const raw = process.env.M2D_MANUSCRIPT_REVISIONS || "{}";
      revisions = JSON.parse(raw.startsWith("br:") ? brotliDecompressSync(Buffer.from(raw.slice(3), "base64")).toString("utf8") : raw);
    } catch {
      return library;
    }
    if (!revisions || typeof revisions !== "object") return library;
    return {
      ...library,
      articles: library.articles.map((article: any) => ({
        ...article,
        ...revisions[article.code],
      })),
    };
  } catch { return null; }
}
const library = reviewLibrary();
function nextArticleReviewItems() {
  try {
    const articles = JSON.parse(process.env.M2D_NEXT_ARTICLES || "[]");
    if (!Array.isArray(articles)) return [];
    return articles.filter((a: any) => Number.isInteger(a.number) && a.number >= 13 && a.number <= 16 && typeof a.title === "string" && typeof a.subtitle === "string" && /^[\w-]{20,}$/.test(a.driveId)).map((a: any) => ({
      id: `article-next-${a.number}-v2`, channel: "Website", kind: "Article",
      story: `D${a.number - 12}`, series: "December · New articles",
      title: a.title, owner: "Ryan", status: "Needs approval", version: 2,
      reviewStage: "first", excerpt: a.subtitle,
      why: "New article for your first feedback round. Read the full manuscript and the Notes for Ryan at the end, then leave your comments or approve this version. These articles are not published yet.",
      assets: [{ label: "Read manuscript + questions", href: `https://drive.google.com/file/d/${a.driveId}/view` }],
    }));
  } catch { return []; }
}
const nextArticleReviews = nextArticleReviewItems();

function januaryEditorialReview() {
  const raw = process.env.M2D_JANUARY_2027_REVIEW;
  if (!raw) return [];
  let packet;
  try {
    const json = raw.startsWith("br:")
      ? brotliDecompressSync(Buffer.from(raw.slice(3), "base64")).toString("utf8")
      : raw;
    packet = JSON.parse(json);
  } catch { return []; }
  const { article, plan, social16 } = packet || {};
  if (!Array.isArray(article?.sections) || !Array.isArray(plan?.sections)) return [];
  const review = { channel: "Website", owner: "Ryan", status: "Needs approval", version: 1, reviewStage: "first" };
  const artwork = nextArticleReviews.find(item => item.id === "article-next-16-v2");
  return [
    { ...review, id: "editorial-plan-jan27-v1", kind: "Editorial plan", title: plan.title,
      reviewSections: plan.sections,
      ...(plan.locked ? { status: "Locked", owner: "Fran", reviewStage: undefined,
        why: "Fran has locked the sequence. You can comment here on the plan and review each manuscript in its own entry." }
        : { why: "Approval applies to the calendar and channel cadence. Each article has its own review." }) },
    { ...review, id: "article-next-17-v1", kind: "Article", series: "17 · For owners and captains",
      title: article.title, excerpt: article.excerpt, why: article.why,
      reviewSections: [...article.sections, { heading: "Source", links: [article.source] }] },
    ...(artwork && social16?.linkedin && social16?.x ? [{
      ...review, id: "social-next-16-v1", channel: "LinkedIn", kind: "LinkedIn + X",
      title: artwork.title, story: artwork.story, post: social16.linkedin, xPost: social16.x,
      why: "Review both drafts together. On the article’s publication day, its live link goes in the first LinkedIn comment and at the end of the X post.",
      assets: [{ label: "Read accompanying article", go: "item:" + artwork.id }],
    }] : []),
  ];
}
const januaryReviews = januaryEditorialReview();

const publishedArticles: Record<string, any> = {
  "article-b04-v3": { url: "https://www.m2develop.com/stories/the-interior-design-budget/", at: "2026-12-23" },
  "article-b05-v3": { url: "https://www.m2develop.com/stories/how-to-choose-the-right-yacht-interior-designer/", at: "2026-12-23" },
  "article-b01-v3": { url: "https://www.m2develop.com/stories/what-it-takes-to-make-it-yours/", at: "2026-11-30" },
  "article-b02-v3": { url: "https://www.m2develop.com/stories/from-finishing-touch-to-second-chapter/", at: "2026-11-30" },
  "article-b03-v3": { url: "https://www.m2develop.com/stories/when-to-bring-in-a-designer-for-a-new-build/", at: "2026-11-30" },
};
// A client-supplied final clears review only for the version it belongs to.
function editorialReviewState(version: number, suppliedFinalVersion: number | undefined, stage: string | undefined, why: string) {
  if (version === suppliedFinalVersion) {
    return { owner: "Fran", status: "Approved", why: "Ryan supplied the final wording. Fran coordinates publication." };
  }
  return { owner: "Ryan", status: "Needs approval", reviewStage: stage || "first", why };
}

const articleReviews = library ? library.articles.map((a: any) => ({
  id: `article-${a.code.toLowerCase()}-v${a.articleVersion || 2}`,
  historyItemIds: Array.from({length: Math.max(0, (a.articleVersion || 2) - 2)}, (_, i) => `article-${a.code.toLowerCase()}-v${i+2}`),
  reviewSections: a.reviewSections,
  historyItemId: a.code === "B06" ? "brokers" : `article-${a.code.toLowerCase()}`,
  channel: "Website", kind: "Article", story: a.code, title: a.title,
  series: a.code.startsWith("B") ? "Build · revised manuscript" : "Monthly · Oct 20 to Nov 20 · revised manuscript",
  version: a.articleVersion || 2,
  publication: publishedArticles[`article-${a.code.toLowerCase()}-v${a.articleVersion || 2}`],
  excerpt: a.subtitle || "Read the revised manuscript below, then approve this article or request changes. Each article has its own decision.",
  ...editorialReviewState(a.articleVersion || 2, a.code === "B06" ? undefined : a.finalArticleVersion, a.reviewStage, a.reviewNote || "This manuscript is ready for review."),
  assets: [{ label: "Read manuscript", href: a.articleUrl || `https://drive.google.com/file/d/${a.articleDriveId}/view` },
    ...(publishedArticles[`article-${a.code.toLowerCase()}-v${a.articleVersion || 2}`] ? [{ label: "Read published article", href: publishedArticles[`article-${a.code.toLowerCase()}-v${a.articleVersion || 2}`].url }] : [])],
})) : articleReviewItems();
const publishedLinkedIn: Record<string, any> = {
  "social-b01-v2": { at: "2026-12-01T10:00:00-05:00", url: "https://www.linkedin.com/feed/update/urn:li:share:7533547459411804160" },
  "social-b02-v2": { at: "2026-12-03T14:30:00-05:00", url: "https://www.linkedin.com/feed/update/urn:li:share:7534338450926354432" },
  "social-b03-v2": { at: "2026-12-08T10:00:00-05:00", url: "https://www.linkedin.com/feed/update/urn:li:share:7536083587528507392" },
};
const scheduledLinkedIn: Record<string, any> = {
  "social-b04-v2": {
    at: "2026-12-24T10:00:00-05:00", network: "LinkedIn", postId: 482808671, verifiedAt: "2026-12-23",
    plannerUrl: "https://app.metricool.com/planner/calendar?blogId=8289243&openWithPostUuid=-178107280875435542",
  },
  "social-b05-v2": {
    at: "2026-12-30T10:00:00-05:00", network: "LinkedIn", postId: 482809064, verifiedAt: "2026-12-23",
    plannerUrl: "https://app.metricool.com/planner/calendar?blogId=8289243&openWithPostUuid=-4919292407346543494",
  },
};
const socialReviews = library ? library.articles.map((a: any) => ({
  id: `social-${a.code.toLowerCase()}-v${a.socialVersion || 1}`, historyItemIds: a.socialVersion > 1 ? [`social-${a.code.toLowerCase()}-v1`] : [], channel: "LinkedIn", kind: "LinkedIn + X", story: a.code,
  title: a.title, version: a.socialVersion || 1,
  post: a.linkedin, xPost: a.x,
  publication: publishedLinkedIn[`social-${a.code.toLowerCase()}-v${a.socialVersion || 1}`],
  publicationSchedule: scheduledLinkedIn[`social-${a.code.toLowerCase()}-v${a.socialVersion || 1}`],
  ...editorialReviewState(a.socialVersion || 1, a.code === "B06" ? undefined : a.finalSocialVersion, a.reviewStage, "Review both versions here. Approval covers the LinkedIn post and its X version. Selected editions go out on the day their website article is published."),
  ...(a.code === "B06" ? {
    owner: "Ryan", status: "Needs approval", reviewStage: "final",
    reviewHeading: "Your final copy is ready to approve.",
    reviewDetail: "Proposed LinkedIn date: January 6 at 10:00 am, Fort Lauderdale time. This is your final wording, unchanged.",
    plannedPublication: { at: "2027-01-06T10:00:00-05:00", network: "LinkedIn" },
    why: "Please approve this post and its accompanying article. Fran will publish the article, check its link and schedule LinkedIn after your approval. Nothing is scheduled yet.",
  } : {}),
  assets: [...(publishedArticles[`article-${a.code.toLowerCase()}-v${a.articleVersion || 2}`] ? [{ label: "Read published article", href: publishedArticles[`article-${a.code.toLowerCase()}-v${a.articleVersion || 2}`].url }] : []), { label: "Read accompanying article", href: a.articleUrl || `https://drive.google.com/file/d/${a.articleDriveId}/view` },
    ...(a.linkedinUrl ? [{ label: "Read revised LinkedIn", href: a.linkedinUrl }, { label: "Read revised X", href: a.xUrl }] : a.socialDriveId ? [{ label: "Open LinkedIn + X document", href: `https://drive.google.com/file/d/${a.socialDriveId}/view` }] : [])],
})) : [];
const publishedCarousels: Record<string, {at: string; url: string}> = {
  "ig-carousel-01-v2": {
    "at": "2026-11-30",
    "url": "https://www.instagram.com/p/DgYKWxZlZA4/"
  },
  "ig-carousel-02-v2": {
    "at": "2026-12-02",
    "url": "https://www.instagram.com/p/DgdUC3XClVv/"
  },
  "ig-carousel-03-v2": {
    "at": "2026-12-08",
    "url": "https://www.instagram.com/p/DgswuLhDX4Q/"
  },
  "ig-carousel-04-v2": {
    "at": "2026-12-10",
    "url": "https://www.instagram.com/p/DgxcSK-Deol/"
  }
};
const scheduledCarousels: Record<string, any> = {
  "ig-carousel-05-v2": {
    "at": "2026-12-15T10:00:00-05:00",
    "plannerUrl": "https://app.metricool.com/planner/calendar?blogId=8289243&openWithPostUuid=-3187516324382554729",
    "verifiedAt": "2026-12-12",
    "postId": 461393450
  },
  "ig-carousel-06-v2": {
    "at": "2026-12-22T14:30:00-05:00",
    "plannerUrl": "https://app.metricool.com/planner/calendar?blogId=8289243&openWithPostUuid=3225587492225764766",
    "verifiedAt": "2026-12-12",
    "postId": 464884275
  },
  "ig-carousel-07-v2": {
    "at": "2026-12-29T14:30:00-05:00",
    "plannerUrl": "https://app.metricool.com/planner/calendar?blogId=8289243&openWithPostUuid=-7744920094768806375",
    "verifiedAt": "2026-12-12",
    "postId": 464884138
  }
};
const carouselReviews = library ? library.carousels.map((a: any) => {
  const id = a.version > 1 ? `${a.id}-v${a.version}` : a.id;
  const publication = publishedCarousels[id];
  return {
    id, historyItemIds: a.version > 1 ? [a.id] : [], title: a.title, channel: "Instagram", kind: "Carousel", owner: "Ryan", status: "Needs approval", version: a.version || 1,
    publication, publicationSchedule: scheduledCarousels[id],
    caption: a.caption,
    reviewNote: a.reviewNote,
    reviewStage: a.reviewStage || "first",
    reviewDetail: a.brandAdapted ? "Brand guidelines applied" : "",
    excerpt: "Open this carousel to review its slides and caption. Approve this carousel or request changes here.",
    why: "Your decision applies to this carousel only. Publication order is set after approval.",
    assets: [
      ...(publication ? [{ label: "View on Instagram", href: publication.url }] : []),
      ...(a.pdfUrl ? [{ label: "Review carousel PDF", href: a.pdfUrl }] : []),
      { label: "Open slides and caption", href: `https://drive.google.com/drive/folders/${a.driveId}` },
      ...(a.previousDriveId ? [{ label: "Previous version", href: `https://drive.google.com/drive/folders/${a.previousDriveId}` }] : []),
    ],
  };
}) : [];


const reelReviews = [
  {
    "id": "ig-reel-01-v2",
    "historyItemIds": [
      "s1-01"
    ],
    "channel": "IG Reels",
    "kind": "Reel",
    "series": "The Sanctuary Series · 01",
    "title": "The first morning",
    "owner": "Ryan",
    "status": "Needs approval",
    "version": 2,
    "reviewStage": "first",
    "excerpt": "Watch this video in Google Drive, read its caption in The Sanctuary Series document, then approve this reel or request changes.",
    "why": "Your decision applies to this video and its matching caption only. One reel per week, after approval.",
    "assets": [
      {
        "label": "Watch reel in Google Drive",
        "href": "https://drive.google.com/file/d/1VmXCHbsadRzi8ZBkoInYsgbduxT_Vf1v/view"
      },
      {
        "label": "Read caption 01 · The Sanctuary Series",
        "href": "https://drive.google.com/file/d/1hXUErB_aQeGCZV9tP0EDf8k_0-MUGVYs/view"
      }
    ]
  },
  {
    "id": "ig-reel-02-v2",
    "historyItemIds": [
      "s1-02"
    ],
    "channel": "IG Reels",
    "kind": "Reel",
    "series": "The Sanctuary Series · 02",
    "title": "The table that became a desk",
    "owner": "Ryan",
    "status": "Needs approval",
    "version": 2,
    "reviewStage": "first",
    "excerpt": "Watch this video in Google Drive, read its caption in The Sanctuary Series document, then approve this reel or request changes.",
    "why": "Your decision applies to this video and its matching caption only. One reel per week, after approval.",
    "assets": [
      {
        "label": "Watch reel in Google Drive",
        "href": "https://drive.google.com/file/d/1nvEx_iDlrp0tZ_1NGpFIhKCXMHBWnI2J/view"
      },
      {
        "label": "Read caption 02 · The Sanctuary Series",
        "href": "https://drive.google.com/file/d/1hXUErB_aQeGCZV9tP0EDf8k_0-MUGVYs/view"
      }
    ]
  },
  {
    "id": "ig-reel-03-v2",
    "historyItemIds": [
      "s1-03"
    ],
    "channel": "IG Reels",
    "kind": "Reel",
    "series": "The Sanctuary Series · 03",
    "title": "Lunch for eight",
    "owner": "Ryan",
    "status": "Needs approval",
    "version": 2,
    "reviewStage": "first",
    "excerpt": "Watch this video in Google Drive, read its caption in The Sanctuary Series document, then approve this reel or request changes.",
    "why": "Your decision applies to this video and its matching caption only. One reel per week, after approval.",
    "assets": [
      {
        "label": "Watch reel in Google Drive",
        "href": "https://drive.google.com/file/d/12TwlWr4xIjukU3YRWhpe1kCkWXqidDxI/view"
      },
      {
        "label": "Read caption 03 · The Sanctuary Series",
        "href": "https://drive.google.com/file/d/1hXUErB_aQeGCZV9tP0EDf8k_0-MUGVYs/view"
      }
    ]
  },
  {
    "id": "ig-reel-04-v2",
    "historyItemIds": [
      "s1-04"
    ],
    "channel": "IG Reels",
    "kind": "Reel",
    "series": "The Sanctuary Series · 04",
    "title": "The piece with a story",
    "owner": "Ryan",
    "status": "Needs approval",
    "version": 2,
    "reviewStage": "first",
    "excerpt": "Watch this video in Google Drive, read its caption in The Sanctuary Series document, then approve this reel or request changes.",
    "why": "Your decision applies to this video and its matching caption only. One reel per week, after approval.",
    "assets": [
      {
        "label": "Watch reel in Google Drive",
        "href": "https://drive.google.com/file/d/1BQH7itY5w3zqj5DiK4xQCl9gZ-PGAEy3/view"
      },
      {
        "label": "Read caption 04 · The Sanctuary Series",
        "href": "https://drive.google.com/file/d/1hXUErB_aQeGCZV9tP0EDf8k_0-MUGVYs/view"
      }
    ]
  },
  {
    "id": "ig-reel-05-v2",
    "historyItemIds": [
      "s1-05"
    ],
    "channel": "IG Reels",
    "kind": "Reel",
    "series": "The Sanctuary Series · 05",
    "title": "Dinner moves up",
    "owner": "Ryan",
    "status": "Needs approval",
    "version": 2,
    "reviewStage": "first",
    "excerpt": "Watch this video in Google Drive, read its caption in The Sanctuary Series document, then approve this reel or request changes.",
    "why": "Your decision applies to this video and its matching caption only. One reel per week, after approval.",
    "assets": [
      {
        "label": "Watch reel in Google Drive",
        "href": "https://drive.google.com/file/d/19ymVZmo4EQuZKm_SCgzW8EYrJijPNew8/view"
      },
      {
        "label": "Read caption 05 · The Sanctuary Series",
        "href": "https://drive.google.com/file/d/1hXUErB_aQeGCZV9tP0EDf8k_0-MUGVYs/view"
      }
    ]
  },
  {
    "id": "ig-reel-06-v2",
    "historyItemIds": [
      "s1-06"
    ],
    "channel": "IG Reels",
    "kind": "Reel",
    "series": "The Sanctuary Series · 06",
    "title": "The last light",
    "owner": "Ryan",
    "status": "Needs approval",
    "version": 2,
    "reviewStage": "first",
    "excerpt": "Watch this video in Google Drive, read its caption in The Sanctuary Series document, then approve this reel or request changes.",
    "why": "Your decision applies to this video and its matching caption only. One reel per week, after approval.",
    "assets": [
      {
        "label": "Watch reel in Google Drive",
        "href": "https://drive.google.com/file/d/1aHGBJpGWoa8v9H1xV_uSiuek0Ct0pKJx/view"
      },
      {
        "label": "Read caption 06 · The Sanctuary Series",
        "href": "https://drive.google.com/file/d/1hXUErB_aQeGCZV9tP0EDf8k_0-MUGVYs/view"
      }
    ]
  }
];

// Final video-caption pairs for Ryan to approve. Previous decisions remain in History.
const finalReelCaptions: Record<number, string> = {
  "1": "The first coffee can wait a little.\n\nMorning light across the table, a book within reach, and a seat by the window. I love a corner that gives you a reason to stay before the day gets going.\n\n#m2develop",
  "2": "The best office I know comes with a horizon.\n\nOn most boats we design, the workday finds its own spot by the window. A laptop, a notebook, the morning light. The phone lights up once. Some calls can wait. The view won't.\n\n#m2develop",
  "3": "The table for eight always seats twelve.\n\nDominoes after dessert. Somebody's hat left on the sofa. Some call it sobremesa, that long stretch after the meal, and the aft deck is where it lives.\n\n#m2develop",
  "4": "Some boats we design have one piece that belongs only to the owner.\n\nA painting from a trip, a book that stays open to the same page. Where that piece goes quietly shapes how the whole room comes together.\n\nIf you had a yacht, what's the first thing you'd bring with you?\n\n#m2develop",
  "5": "Candlelight, a breeze, and the whole evening ahead.\n\nLanterns glowing on the flybridge, a throw blanket for when it cools, and a setting that turns a meal into an evening.\n\n#m2develop",
  "6": "The day ends on your terms.\n\nA chess game left mid-move, two glasses, and the lights coming on. Sometimes this is where you end up staying for the rest of the evening.\n\n#m2develop"
}
const finalReelNotes: Record<number, string> = {
  "1": "New video and caption for your review: a different interior, with no coffee steam. This is an AI-generated concept scene.",
  "2": "Your revised cut is unchanged. The caption now says “The phone lights up once” because the phone is face up in the video.",
  "3": "Your December 17 caption, unchanged. The lunch, dominoes and hat stay with this reel.",
  "4": "Your accepted 3.25-second cut is unchanged and ends before the page turn. Your December 17 caption is below.",
  "5": "The video is unchanged. Your December 17 caption is below.",
  "6": "The video is unchanged. This proposed caption follows the chess game and evening light, so it is distinct from Lunch for eight."
}
const revisedReels = reelReviews.map((reel, index) => {
  const number = index + 1
  const videoUrl = `/media/m2d/sanctuary/reel-${String(number).padStart(2, '0')}-v4.mp4`
  return {
    ...reel,
    id: reel.id.replace('-v2', '-v4'),
    version: 4,
    owner: 'Ryan',
    status: 'Needs approval',
    historyItemId: number === 1 ? reel.id : reel.id.replace('-v2', '-v3'),
    historyItemIds: [...reel.historyItemIds, reel.id, ...(number === 1 ? [] : [reel.id.replace('-v2', '-v3')])],
    videoUrl,
    caption: finalReelCaptions[number],
    assets: [{label: 'Open video', href: videoUrl}],
    reviewStage: 'final',
    reviewDetail: finalReelNotes[number],
    excerpt: 'Watch the video and review the caption below.',
    why: 'Your approval covers this video and caption together.',
  }
})

function numberEditorialItems(items: any[]) {
  const plan = items.find(item => item.kind === "Editorial plan");
  if (plan?.status !== "Locked") return items;

  for (const section of plan.reviewSections || []) {
    for (const link of section.links || []) {
      const latest = items.find(item => item.historyItemIds?.includes(link.go?.replace(/^item:/, "")));
      if (latest && link.go?.startsWith("item:")) {
        link.go = "item:" + latest.id;
        if (latest.kind === "Article" && latest.status === "Approved" && link.articleNumber) {
          const parts = link.label.split(" · ");
          if (parts.length === 4) {
            parts[2] = latest.title;
            link.label = parts.join(" · ");
          }
        }
      }
    }
  }
  const slots = new Map<string, { number: number; month: string }>();
  for (const section of plan.reviewSections) {
    for (const link of section.links || []) {
      if (link.articleNumber) slots.set(link.go.slice(5), { number: link.articleNumber, month: section.editorialMonth });
    }
  }
  const articleByStory = new Map<string, string>();
  for (const article of items.filter(item => item.kind === "Article" && item.story)) {
    articleByStory.set(article.story, article.id);
    if (publishedArticles[article.id]) {
      slots.set(article.id, { number: Number(article.story.slice(1)), month: "November 2026" });
    }
  }
  return items.map(item => {
    const id = item.kind === "LinkedIn + X" ? articleByStory.get(item.story) : item.id;
    const slot = slots.get(id);
    if (!slot) return item;
    return { ...item, articleNumber: slot.number, series: `Article ${String(slot.number).padStart(2, "0")} · ${slot.month}` };
  });
}

export const m2d = {
  salesAsOf, crmAsOf,
  slug: "m2d",
  name: "M2Develop",
  clients: ["Ryan"],
  // Bump these in the same commit as any content change below.
  updatedAt: "2026-12-23T17:30:00Z",
  updatedBy: "Fran",
  objective: "Build trust with owners, brokers and captains through useful stories and a consistent publishing rhythm.",
  phase: "Articles and social content ready for individual review.",
  reviewHub: true,
  channels: {
    Sales: { label: "SALES", blurb: "Coordinate meetings and review messages after a connection is accepted." },
    Instagram: { label: "IG Carousels", blurb: "One carousel and one reel each week. Use fresh images and keep #m2develop as the only hashtag. All times are in Fort Lauderdale time.", links: [{ label: "Instagram strategy", href: STRATEGY_PDF }] },
    "IG Reels": { blurb: "Six videos with updated captions, ready for your review. One reel per week after approval." },
    LinkedIn: { label: "LinkedIn / X", blurb: januaryReviews.length ? "One post on each channel in a usual week, on the day the lead article goes live. A second post on either channel is optional with your agreement, up to two per channel per week." : "Twelve article-led pairs. Read the LinkedIn post and its X version together, then approve each pair. Three approved LinkedIn posts are scheduled for December 1, 3 and 8, with project photographs and the article link in the first comment. X is not connected and is not scheduled." },
    X: { label: "Earlier X posts", blurb: "Earlier X posts and feedback. New X versions are paired with their LinkedIn posts in LinkedIn / X." },
    "Hull Notes": { blurb: "Your newsletter, sent from Beehiiv to your list. The show issue goes out the Friday of show week." },
    Website: { label: "Articles", links: januaryReviews.length ? [{ label: "Open the editorial calendar through January", go: "item:editorial-plan-jan27-v1" }] : [], blurb: nextArticleReviews.length ? "Four new December articles are ready for your first feedback round. Each manuscript includes a short Notes for Ryan section. Earlier articles and their review history remain below." : articleReviews.length ? "Read each current article, then approve it or request changes here." : "Articles on m2develop.com/stories and the case studies." },
  },
  scope: {
    title: "Build, agreed 31 August",
    lines: [
      { name: "Website", done: 1, total: 1, note: "Live at m2develop.com. Contact and Studio are done. Nothing outstanding." },
      { name: "Articles", done: 4, total: 12, note: "Four published. The remaining Build drafts are in Site & articles for review." },
      { name: "LinkedIn posts", done: 5, total: 12, note: "Five previously recorded as live. Twelve new LinkedIn and X pairs are ready for review." },
      { name: "Instagram", done: 0, total: 14, note: "Fourteen carousels with individual links and approval buttons. The six reels have their own IG Reels review section.", onClient: true },
      { name: "Case studies", done: 0, total: 5, note: "One 45 minute call per project. You talk, we write.", onClient: true },
      { name: "Marty Lowe: site, blog, LinkedIn", done: 0, total: 3, note: "In her own space, at her pace." },
      { name: "CRM in Attio", done: 1, total: 1, note: "Live. Your contact list is the next step.", onClient: true },
    ],
  },
  results: [
    { value: "1 November", label: "First monthly read: comments, saves and conversations started." },
    { value: "Hull Notes", label: "Subscribers and opens, read from the first issue onward." },
  ],
  items: numberEditorialItems([
    ...salesItems,
    ...socialReviews,
    ...carouselReviews,
    { id: "car-all", channel: "Instagram", kind: "Carousels", forWho: "For owners and brokers", title: "Earlier carousel folder and feedback", owner: "Fran", status: library ? "On hold" : "Needs approval", version: 1,
      why: "Fourteen pieces, nine slides each, built from M2D’s own photography. Real photographs, no animation, and no AI content label on any of them. Open the folder, go through them, and tell me which ones go out and in what order.",
      assets: [{ label: "Open the folder", href: CAROUSELS }], eden: "Not scheduled yet" },
    ...revisedReels,

    // ── LinkedIn

    { id: "li-hull", channel: "LinkedIn", kind: "LinkedIn post", title: "Walk a dock today and you can tell", date: "2026-10-28", at: "7:30 am", owner: "Ryan", status: "Needs approval", version: 2, story: "two-oceans",
      why: "Day one of the show, in your own words. Every line but the opening and the close is text you already approved and that is live on the site, so it needs nothing from you except a yes.",
      assets: [{ label: "The article", href: "https://www.m2develop.com/stories/one-yacht-two-oceans/" }], eden: "Draft in Eden, not scheduled yet",
      post: "Walk a dock at Fort Lauderdale today and you can tell.\n\nTwo hulls of the same model, six months apart, and the second one feels like a different boat. That is not an accident, and it is not a compromise. It is a design decision, made on purpose.\n\nA yacht is designed for a place and a way of living before it is designed for a floor plan. The first hull of a model is usually conceived in the Mediterranean. The next one crosses to the Caribbean and the coasts of the Americas, where the days are longer, the sun sits differently, and life unfolds in its own rhythm on the water.\n\nOwners rarely name it. They say the second one feels bigger, or calmer, or simply more like theirs.\n\nThe show runs through Sunday. Walk a few and you will see it.\n\nm2develop.com/stories/one-yacht-two-oceans" },
    { id: "show-floor", channel: "LinkedIn", kind: "Input", title: "From the show floor: what you’re seeing", date: "2026-10-28", at: "Wed to Sun", owner: "Ryan", status: "Needs input", version: 1,
      why: "Show week is the one week nothing can be written ahead. Short posts from the floor, written while it is happening, for LinkedIn and X, twice each across the show.",
      askHow: "While you are on the floor, take photos and the odd selfie. Whatever you catch, send it over and we write it the same night and bring it back here for your approval." },
    { id: "li-marty-flibs", channel: "LinkedIn", kind: "LinkedIn post", title: "Marty, Bertram and the Americas edition", date: "2026-10-21", owner: null, status: "Live", version: 1, assets: [{ label: "On LinkedIn", href: RYAN_LI }], result: "Read at month end" },
    { id: "li-collab", channel: "LinkedIn", kind: "LinkedIn post", title: "Two studios, working together", date: "2026-10-20", owner: null, status: "Live", version: 1, assets: [{ label: "On LinkedIn", href: RYAN_LI }], result: "Read at month end" },
    { id: "li-riva", channel: "LinkedIn", kind: "LinkedIn post", title: "Riva", owner: null, status: "Live", version: 1, assets: [{ label: "On LinkedIn", href: RYAN_LI }] },
    { id: "li-craft", channel: "LinkedIn", kind: "LinkedIn post", title: "The craft", owner: null, status: "Live", version: 1, assets: [{ label: "On LinkedIn", href: RYAN_LI }] },
    { id: "li-intro", channel: "LinkedIn", kind: "LinkedIn post", title: "Introduction", date: "2026-10-01", owner: null, status: "Live", version: 1, assets: [{ label: "On LinkedIn", href: RYAN_LI }], result: "Read at month end" },

    // ── X
    { id: "x-hull", channel: "X", kind: "X thread", title: "Walk a dock today and you can tell", date: "2026-10-28", at: "12:00 pm", owner: "Ryan", status: "Needs approval", version: 2, story: "two-oceans",
      why: "The same opening for X, with the article at the end.", assets: [{ label: "The article", href: "https://www.m2develop.com/stories/one-yacht-two-oceans/" }], eden: "Not in Eden yet. The X account connected in Eden is Fran’s, not Ryan’s.",
      post: "Walk a dock at Fort Lauderdale today and you can tell.\n\nTwo hulls of the same model, six months apart, and the second one feels like a different boat. That is not an accident, and it is not a compromise. It is a design decision, made on purpose.\n\nm2develop.com/stories/one-yacht-two-oceans" },
    { id: "hn-2", channel: "Hull Notes", kind: "Newsletter", title: "Hull Notes, issue 2: the show issue", date: "2026-10-30", at: "7:30 am", owner: "Fran", status: "Drafting", version: 1,
      why: "What to look at inside a boat in eleven minutes, sent from you to your list the Friday of show week." },

    // ── Website
    { id: "guide", channel: "Website", kind: "Input", title: "Seven answers for the boat show guide", owner: "Ryan", status: "Needs input", version: 1,
      why: "The one article only you can write: what should you look for in a yacht interior at the Fort Lauderdale boat show? Open since 13 October.",
      ask: ["When you staged a boat for a show, what did you bring aboard that doesn’t come with the boat?", "What’s the first thing you look at when you step onto a boat at a show?", "What should a buyer ask about the interior that almost nobody asks?", "What’s the difference between the boat dressed for the show and the one that gets delivered?", "Which details tell you a boat was designed for this market?", "What do people fall in love with at a show that they’d struggle to live with?", "What can be changed after you buy, and what can’t?"],
      askHow: "A reply by email or a ten-minute voice note is enough. Send it to fran@thecruda.com." },
    { id: "cases", channel: "Website", kind: "Input", title: "Five case studies: one 45 minute call per project", owner: "Ryan", status: "Needs input", version: 1,
      why: "The case studies and the next articles come from these conversations. You talk, we write. Open since 13 October.", askHow: "Reply to Fran with five times that work for you, one per project." },
    ...januaryReviews,
    ...nextArticleReviews,
    ...articleReviews,
    { id: "a-two-oceans", channel: "Website", kind: "Article", title: "One yacht, two oceans", date: "2026-10-19", owner: null, status: "Live", version: 1, story: "two-oceans", assets: [{ label: "Read the article", href: "https://www.m2develop.com/stories/one-yacht-two-oceans/" }], result: "Read at month end" },
    { id: "a-own", channel: "Website", kind: "Article", title: "How do you make a luxury yacht feel like your own?", date: "2026-10-12", owner: null, status: "Live", version: 1, assets: [{ label: "Read the article", href: "https://www.m2develop.com/stories/make-a-yacht-feel-like-your-own/" }] },
    { id: "a-studios", channel: "Website", kind: "Article", title: "Two Studios, One Vision", date: "2026-10-09", owner: null, status: "Live", version: 1, assets: [{ label: "Read the article", href: "https://www.m2develop.com/stories/two-studios-one-vision/" }] },
    { id: "a-letter", channel: "Website", kind: "Article", title: "Are you building this to be looked at, or to be lived in?", date: "2026-10-07", owner: null, status: "Live", version: 1, assets: [{ label: "Read the article", href: "https://www.m2develop.com/stories/founder-letter/" }] },

  ]),
};
