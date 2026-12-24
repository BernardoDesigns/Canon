/** The pages of a person's own company stand behind the look at its documents, and Evals leads to an example company (docs/specs/empty-pages.md). */
import { describe, expect, it } from "vitest";
import Evals from "../../app/[tenant]/evals/page.tsx";
import Review from "../../app/[tenant]/review/page.tsx";
import Graph from "../../app/[tenant]/wiki/graph/page.tsx";
import Wiki from "../../app/[tenant]/wiki/page.tsx";
import { NeedsDocuments } from "../../components/documents/NeedsDocuments.tsx";
import { GraphPage } from "../../components/graph/GraphPage.tsx";
import { ReviewRoute } from "../../components/review/ReviewRoute.tsx";
import { WikiPage } from "../../components/wiki/WikiPage.tsx";

const params = (tenant: string) => Promise.resolve({ tenant });
const searchParams = Promise.resolve({});

describe("the pages about the documents", () => {
  it("look at them first, and start over with another company", async () => {
    for (const [page, section, inside] of [
      [await Wiki({ params: params("mine"), searchParams }), "wiki", WikiPage],
      [await Graph({ params: params("mine"), searchParams }), "wiki", GraphPage],
      [await Review({ params: params("mine") }), "review", ReviewRoute],
    ] as const) {
      expect(page.type).toBe(NeedsDocuments);
      expect(page.key).toBe("mine");
      expect(page.props).toMatchObject({ company: { id: "mine" }, section });
      expect(page.props.children.type).toBe(inside);
    }
  });

  it("say that a question can't be settled in a person's own company, and only there", async () => {
    expect((await Review({ params: params("mine") })).props.children.props.closed).toBe("own");
    expect((await Review({ params: params("halden-goods") })).props.children.props.closed).toBeUndefined();
  });

  it("lead from Evals to the first example company", async () => {
    expect((await Evals({ params: params("mine") })).props.example.id).toBe("halden-goods");
  });
});
