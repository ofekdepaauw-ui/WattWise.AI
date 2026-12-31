export interface TavilySourceItem {
  title: string;
  url: string;
  snippet: string;
  domain: string;
}

export interface LiveMarketBenchmark {
  query: string;
  sourceCount: number;
  topSourceTitle?: string;
  topSourceUrl?: string;
  extractedRate?: number;
  extractedDiscountPct?: number;
  benchmarkNote: string;
  appliedToSavings: boolean;
}

interface RawTavilyResult {
  title?: string;
  url?: string;
  content?: string;
}

function safeDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "web";
  }
}

function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/**
 * Converts raw Tavily search results into structured source cards and extracts
 * a conservative competing electricity rate or supplier discount percentage
 * strictly bounded against the user's current rate so noisy web snippets never
 * produce unrealistic savings numbers.
 */
export function extractLiveMarketBenchmark(params: {
  results: RawTavilyResult[];
  query: string;
  currency: string;
  currentRate: number;
  isHebrew: boolean;
}): {
  tavilyItems: TavilySourceItem[];
  tavilySources: string[];
  tavilySnippets: string[];
  liveMarketBenchmark: LiveMarketBenchmark;
} {
  const { results, query, currency, currentRate, isHebrew } = params;

  const tavilyItems: TavilySourceItem[] = results
    .filter((r) => Boolean(r?.url && r?.title))
    .slice(0, 4)
    .map((r) => {
      const url = String(r.url).trim();
      const title = String(r.title).trim();
      const snippet = String(r.content || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 220);
      return {
        title,
        url,
        snippet,
        domain: safeDomain(url),
      };
    });

  const tavilySources = tavilyItems.map((i) => `${i.title} (${i.url})`);
  const tavilySnippets = tavilyItems.map(
    (i) => `${i.title}: ${i.snippet.slice(0, 180)} (${i.url})`
  );

  const discountCandidates: number[] = [];
  const rateCandidates: number[] = [];
  const combinedText = tavilyItems
    .map((i) => `${i.title} ${i.snippet}`)
    .join(" | ");

  if (currentRate > 0) {
    if (isHebrew) {
      // Match Israeli private supplier discounts (e.g. "7% הנחה" or "הנחה של 6.5%")
      const pctPatterns = [
        /(\d{1,2}(?:\.\d)?)\s*%\s*(?:הנחה|הנחת|discount|off)/gi,
        /(?:הנחה|הנחת)\s*(?:של\s*)?(?:עד\s*)?(\d{1,2}(?:\.\d)?)\s*%/gi,
      ];
      for (const re of pctPatterns) {
        for (const m of combinedText.matchAll(re)) {
          const pct = Number(m[1]);
          if (Number.isFinite(pct) && pct >= 3 && pct <= 18) {
            discountCandidates.push(pct);
          }
        }
      }

      // Match explicit shekel or agorot per-kWh rates
      const ilsRatePatterns = [
        /(0\.\d{2,3})\s*(?:₪|ש"ח|שח|ils)/gi,
        /(?:₪|ש"ח|שח)\s*(0\.\d{2,3})/gi,
      ];
      for (const re of ilsRatePatterns) {
        for (const m of combinedText.matchAll(re)) {
          const r = Number(m[1]);
          if (
            Number.isFinite(r) &&
            r >= currentRate * 0.55 &&
            r <= currentRate * 0.99
          ) {
            rateCandidates.push(r);
          }
        }
      }
      for (const m of combinedText.matchAll(
        /(\d{2}(?:\.\d)?)\s*(?:אגורות|אג'|אג׳)/gi
      )) {
        const r = Number(m[1]) / 100;
        if (
          Number.isFinite(r) &&
          r >= currentRate * 0.55 &&
          r <= currentRate * 0.99
        ) {
          rateCandidates.push(r);
        }
      }
    } else {
      // Match USD / EUR / GBP per-kWh offers and cents/pence per kWh
      for (const m of combinedText.matchAll(
        /[$€£]\s*(0\.\d{2,4})\s*(?:\/|\s*per\s*)?\s*kwh/gi
      )) {
        const r = Number(m[1]);
        if (
          Number.isFinite(r) &&
          r >= currentRate * 0.45 &&
          r <= currentRate * 0.98
        ) {
          rateCandidates.push(r);
        }
      }
      for (const m of combinedText.matchAll(
        /(\d{1,2}(?:\.\d)?)\s*(?:¢|cents?|p)\s*(?:\/|\s*per\s*)?\s*kwh/gi
      )) {
        const r = Number(m[1]) / 100;
        if (
          Number.isFinite(r) &&
          r >= currentRate * 0.45 &&
          r <= currentRate * 0.98
        ) {
          rateCandidates.push(r);
        }
      }
    }
  }

  let extractedRate = median(rateCandidates);
  const extractedDiscountPct = median(discountCandidates);

  if (extractedRate === undefined && extractedDiscountPct !== undefined && currentRate > 0) {
    extractedRate = currentRate * (1 - extractedDiscountPct / 100);
  }

  const roundedRate =
    extractedRate !== undefined ? Number(extractedRate.toFixed(3)) : undefined;
  const roundedPct =
    extractedDiscountPct !== undefined
      ? Number(extractedDiscountPct.toFixed(1))
      : undefined;

  const top = tavilyItems[0];
  let benchmarkNote =
    tavilyItems.length > 0
      ? `Found ${tavilyItems.length} live sources via Tavily; kept baseline rate because no exact per-kWh quote matched cleanly.`
      : "No live Tavily hits returned; using regional benchmark rate.";

  if (roundedRate !== undefined && roundedPct !== undefined) {
    benchmarkNote = `Tavily snippets cite ~${roundedPct}% competitive supplier discounts (~${currency}${roundedRate.toFixed(3)}/kWh).`;
  } else if (roundedRate !== undefined) {
    benchmarkNote = `Tavily snippets cite a competing rate around ${currency}${roundedRate.toFixed(3)}/kWh.`;
  }

  return {
    tavilyItems,
    tavilySources,
    tavilySnippets,
    liveMarketBenchmark: {
      query,
      sourceCount: tavilyItems.length,
      topSourceTitle: top?.title,
      topSourceUrl: top?.url,
      ...(roundedRate !== undefined ? { extractedRate: roundedRate } : {}),
      ...(roundedPct !== undefined ? { extractedDiscountPct: roundedPct } : {}),
      benchmarkNote,
      appliedToSavings: false, // Caller flips to true only when used to update recommendedRate
    },
  };
}
