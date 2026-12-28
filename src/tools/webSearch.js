import "dotenv/config";
import { isIP } from "node:net";

const OFFICIAL_DOMAINS = {
  openai: ["openai.com"],
  deepmind: ["deepmind.google"],
  anthropic: ["anthropic.com"],
};

// Explicitly approved official cross-domain redirects.
const OFFICIAL_REDIRECT_DOMAINS = {
  "deepmind.google": ["blog.google"],
};

const VERIFICATION_CONCURRENCY = 3;

function getAllowedDomains(query, requestedDomains = []) {
  const text = query.toLowerCase();
  const detectedDomains = [];

  if (/\bopenai\b/i.test(text)) {
    detectedDomains.push(...OFFICIAL_DOMAINS.openai);
  }

  if (/\bgoogle\s+deepmind\b|\bdeepmind\b/i.test(text)) {
    detectedDomains.push(...OFFICIAL_DOMAINS.deepmind);
  }

  if (/\banthropic\b/i.test(text)) {
    detectedDomains.push(...OFFICIAL_DOMAINS.anthropic);
  }

  if (detectedDomains.length > 0) {
    return [...new Set(detectedDomains)];
  }

  return Array.isArray(requestedDomains)
    ? requestedDomains.filter(
        (domain) =>
          typeof domain === "string" &&
          /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(domain)
      )
    : [];
}

function isAnnouncementQuery(query) {
  return /\b(announcement|announcements|announced|introducing|product launch|press release)\b/i.test(
    query
  );
}

function buildSearchQuery(query) {
  if (isAnnouncementQuery(query)) {
    return `${query} official announcement blog article`;
  }

  return query;
}

function isSafePublicHostname(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");

  // Reject IP literals. This avoids direct requests to loopback, private,
  // link-local, and other special-purpose IP ranges.
  if (isIP(host) !== 0) {
    return false;
  }

  const blockedHostnames = [
    "localhost",
    "localhost.localdomain",
    "local",
    "internal",
    "lan",
    "home",
    "test",
    "invalid",
    "example",
  ];

  return !blockedHostnames.some(
    (blocked) => host === blocked || host.endsWith(`.${blocked}`)
  );
}

function isValidHttpUrl(value) {
  try {
    const url = new URL(value);

    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password &&
      isSafePublicHostname(url.hostname)
    );
  } catch {
    return false;
  }
}

function isHostWithinDomain(hostname, domain) {
  const host = hostname.toLowerCase();
  const allowedDomain = domain.toLowerCase();

  return (
    host === allowedDomain ||
    host.endsWith(`.${allowedDomain}`)
  );
}

function isOfficialDomain(url, allowedDomains) {
  try {
    const hostname = new URL(url).hostname.toLowerCase();

    return allowedDomains.some((domain) =>
      isHostWithinDomain(hostname, domain)
    );
  } catch {
    return false;
  }
}

function isDirectArticleUrl(value) {
  try {
    const url = new URL(value);
    const pathname = url.pathname.toLowerCase().replace(/\/$/, "");

    if (!pathname || pathname === "/") {
      return false;
    }

    const rejectedPaths = [
      "/feed",
      "/rss",
      "/blog-categories",
      "/news/announcements",
      "/news/product-releases",
      "/news",
      "/blog",
      "/announcements",
      "/categories",
      "/category",
    ];

    if (rejectedPaths.includes(pathname)) {
      return false;
    }

    const rejectedSegments = [
      "feed",
      "rss",
      "categories",
      "category",
      "announcements",
      "product-releases",
    ];

    const segments = pathname.split("/").filter(Boolean);

    if (
      segments.some((segment) =>
        rejectedSegments.includes(segment)
      )
    ) {
      return false;
    }

    if (/\.(xml|json|rss|atom)$/i.test(pathname)) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

function decodeHtml(value = "") {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) =>
      String.fromCodePoint(Number(code))
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCodePoint(parseInt(code, 16))
    );
}

function getMetaContent(html, attribute, value) {
  const escapedValue = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const patterns = [
    new RegExp(
      `<meta\\s+[^>]*${attribute}=["']${escapedValue}["'][^>]*content=["']([^"']+)["'][^>]*>`,
      "i"
    ),
    new RegExp(
      `<meta\\s+[^>]*content=["']([^"']+)["'][^>]*${attribute}=["']${escapedValue}["'][^>]*>`,
      "i"
    ),
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);

    if (match?.[1]) {
      return decodeHtml(match[1].trim());
    }
  }

  return null;
}

function getJsonLdDates(html) {
  const scripts =
    html.match(
      /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi
    ) || [];

  for (const script of scripts) {
    const json = script
      .replace(/^<script\b[^>]*>/i, "")
      .replace(/<\/script>$/i, "")
      .trim();

    try {
      const data = JSON.parse(json);
      const queue = Array.isArray(data) ? [...data] : [data];

      while (queue.length > 0) {
        const item = queue.shift();

        if (!item || typeof item !== "object") {
          continue;
        }

        if (Array.isArray(item)) {
          queue.push(...item);
          continue;
        }

        if (item.datePublished) {
          return {
            published: item.datePublished,
            modified: item.dateModified || null,
          };
        }

        if (item["@graph"]) {
          queue.push(item["@graph"]);
        }
      }
    } catch {
      // Ignore invalid JSON-LD blocks.
    }
  }

  return {
    published: null,
    modified: null,
  };
}

function extractPageContent(html) {
  const content = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, " ")
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  return decodeHtml(content).slice(0, 6000);
}

function extractPageMetadata(html) {
  const title =
    getMetaContent(html, "property", "og:title") ||
    getMetaContent(html, "name", "twitter:title") ||
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ||
    null;

  const description =
    getMetaContent(html, "name", "description") ||
    getMetaContent(html, "property", "og:description") ||
    null;

  const metaPublishedDate =
    getMetaContent(html, "property", "article:published_time") ||
    getMetaContent(html, "name", "datePublished") ||
    getMetaContent(html, "name", "publish-date") ||
    getMetaContent(html, "name", "publication_date");

  const jsonLdDates = getJsonLdDates(html);

  return {
    title: title ? decodeHtml(title) : null,
    description,
    published_date: metaPublishedDate || jsonLdDates.published,
    modified_date: jsonLdDates.modified,
    content: extractPageContent(html),
  };
}

function getSourceType(url) {
  try {
    const pathname = new URL(url).pathname.toLowerCase();

    if (pathname.includes("/models/model-cards/")) {
      return "model_card";
    }

    if (
      pathname.includes("/blog/") ||
      pathname.includes("/news/")
    ) {
      return "blog_article";
    }

    return "other_article";
  } catch {
    return "other_article";
  }
}

function isAllowedOfficialRedirect(
  currentUrl,
  nextUrl,
  initialUrl,
  allowedDomains
) {
  if (isOfficialDomain(nextUrl, allowedDomains)) {
    return true;
  }

  try {
    const initialHost = new URL(initialUrl).hostname.toLowerCase();
    const currentHost = new URL(currentUrl).hostname.toLowerCase();
    const nextHost = new URL(nextUrl).hostname.toLowerCase();

    const redirectDomains =
      OFFICIAL_REDIRECT_DOMAINS[initialHost] || [];

    const startedFromAllowedDomain = allowedDomains.some((domain) =>
      isHostWithinDomain(initialHost, domain)
    );

    const currentStillOnInitialDomain = allowedDomains.some((domain) =>
      isHostWithinDomain(currentHost, domain)
    );

    return (
      startedFromAllowedDomain &&
      currentStillOnInitialDomain &&
      redirectDomains.some((domain) =>
        isHostWithinDomain(nextHost, domain)
      )
    );
  } catch {
    return false;
  }
}

async function readHtmlWithLimit(response, maxBytes = 2 * 1024 * 1024) {
  if (!response.body) {
    throw new Error("The source page returned an unreadable response.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let html = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      totalBytes += value.byteLength;

      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new Error("The source page is too large to verify.");
      }

      html += decoder.decode(value, { stream: true });
    }

    return html + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

async function fetchOfficialPage(initialUrl, allowedDomains) {
  let currentUrl = initialUrl;

  const verificationDomains = [...allowedDomains];

  for (let attempt = 0; attempt <= 3; attempt++) {
    if (!isValidHttpUrl(currentUrl)) {
      throw new Error("Invalid or unsafe source URL.");
    }

    if (!isOfficialDomain(currentUrl, verificationDomains)) {
      throw new Error(
        `URL is outside the official domain. Target: ${currentUrl}`
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(currentUrl, {
        method: "GET",
        headers: {
          "User-Agent": "Mozilla/5.0 NEXUS-Source-Verification/1.0",
          Accept: "text/html",
        },
        redirect: "manual",
        signal: controller.signal,
      });

      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");

        if (!location || attempt === 3) {
          throw new Error("Too many or invalid redirects.");
        }

        const nextUrl = new URL(location, currentUrl).toString();

        if (!isValidHttpUrl(nextUrl)) {
          throw new Error("Redirect target is an invalid or unsafe URL.");
        }

        if (
          !isAllowedOfficialRedirect(
            currentUrl,
            nextUrl,
            initialUrl,
            allowedDomains
          )
        ) {
          throw new Error(
            `Redirected outside the official domain. Target: ${nextUrl}`
          );
        }

        const nextHost = new URL(nextUrl).hostname.toLowerCase();

        if (!isOfficialDomain(nextUrl, verificationDomains)) {
          const redirectDomain = Object.values(
            OFFICIAL_REDIRECT_DOMAINS
          )
            .flat()
            .find((domain) => isHostWithinDomain(nextHost, domain));

          if (redirectDomain) {
            verificationDomains.push(redirectDomain);
          }
        }

        currentUrl = nextUrl;
        continue;
      }

      if (!response.ok) {
        throw new Error(`Official page returned ${response.status}.`);
      }

      const contentType = response.headers.get("content-type") || "";

      if (!contentType.includes("text/html")) {
        throw new Error("The source is not an HTML article page.");
      }

      const contentLength = Number(response.headers.get("content-length") || 0);

      if (contentLength > 2 * 1024 * 1024) {
        throw new Error("The source page is too large to verify.");
      }

      const html = await readHtmlWithLimit(response);

      if (!html) {
        throw new Error("The official page returned empty content.");
      }

      const metadata = extractPageMetadata(html);

      if (!metadata.title || !metadata.content) {
        throw new Error("Could not extract article title or content.");
      }

      return {
        url: currentUrl,
        ...metadata,
        verified: true,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error("Unable to verify the official page.");
}

export async function webSearch(query, requestedDomains = []) {
  const webSearchStartedAt = performance.now();

  if (!process.env.TAVILY_API_KEY) {
    throw new Error("Tavily API key is missing.");
  }

  if (typeof query !== "string" || !query.trim()) {
    throw new Error("A valid search query is required.");
  }

  const allowedDomains = getAllowedDomains(
    query,
    requestedDomains
  );

  const searchQuery = buildSearchQuery(query);

  const tavilyStartedAt = performance.now();

  console.info("[Performance] Tavily search started");

  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.TAVILY_API_KEY}`,
    },
    body: JSON.stringify({
      query: searchQuery,
      search_depth: "advanced",
      topic: "general",
      max_results: 10,
      include_answer: false,
      include_raw_content: false,
      ...(allowedDomains.length > 0 && {
        include_domains: allowedDomains,
      }),
    }),
  });

  if (!response.ok) {
    const error = await response.text();

    throw new Error(
      `Tavily API Error: ${response.status} - ${error}`
    );
  }

  const data = await response.json();

  console.info(
    `[Performance] Tavily search + response parsing: ${(performance.now() - tavilyStartedAt).toFixed(0)} ms`
  );

  const searchResults = (data.results || [])
    .filter((item) => isValidHttpUrl(item.url))
    .filter((item) => {
      if (allowedDomains.length > 0) {
        return (
          isOfficialDomain(item.url, allowedDomains) &&
          isDirectArticleUrl(item.url)
        );
      }

      return isDirectArticleUrl(item.url);
    });

  const verifiedResults = new Array(searchResults.length);
  let nextIndex = 0;

  async function verifyNextSource() {
    while (true) {
      const index = nextIndex++;

      if (index >= searchResults.length) {
        return;
      }

      const item = searchResults[index];
      const verificationStartedAt = performance.now();

      try {
        const page = await fetchOfficialPage(
          item.url,
          allowedDomains.length > 0
            ? allowedDomains
            : [new URL(item.url).hostname]
        );

        console.info(
          `[Performance] Source verification ${index + 1}/${searchResults.length}: ${(performance.now() - verificationStartedAt).toFixed(0)} ms (success)`
        );

        verifiedResults[index] = {
          search_title: item.title || null,
          search_snippet: item.content || "",
          search_published_date: item.published_date || null,
          url: page.url,
          exact_title: page.title,
          publication_date: page.published_date,
          modified_date: page.modified_date,
          description: page.description,
          article_content: page.content,
          source_type: getSourceType(page.url),
          source_verified: page.verified,
        };
      } catch (error) {
        console.info(
          `[Performance] Source verification ${index + 1}/${searchResults.length}: ${(performance.now() - verificationStartedAt).toFixed(0)} ms (failed)`
        );

        console.warn(
          `Source verification failed for ${item.url}:`,
          error.message
        );
      }
    }
  }

  const workerCount = Math.min(
    VERIFICATION_CONCURRENCY,
    searchResults.length
  );

  await Promise.all(
    Array.from({ length: workerCount }, () => verifyNextSource())
  );

  const results = verifiedResults.filter(Boolean);

  console.info(
    `[Performance] Web search total: ${(performance.now() - webSearchStartedAt).toFixed(0)} ms | candidates: ${searchResults.length} | verified: ${results.length}`
  );

  return {
    query: data.query || searchQuery,
    allowed_domains: allowedDomains,
    total_search_results: searchResults.length,
    total_verified_results: results.length,
    results,
    message:
      results.length === 0
        ? "No official article pages could be verified."
        : null,
  };
}