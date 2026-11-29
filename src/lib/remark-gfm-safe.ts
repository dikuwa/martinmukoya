import { gfmFootnoteFromMarkdown, gfmFootnoteToMarkdown } from "mdast-util-gfm-footnote";
import { gfmStrikethroughFromMarkdown, gfmStrikethroughToMarkdown } from "mdast-util-gfm-strikethrough";
import { gfmTableFromMarkdown, gfmTableToMarkdown } from "mdast-util-gfm-table";
import { gfmTaskListItemFromMarkdown, gfmTaskListItemToMarkdown } from "mdast-util-gfm-task-list-item";
import { gfmFootnote } from "micromark-extension-gfm-footnote";
import { gfmStrikethrough } from "micromark-extension-gfm-strikethrough";
import { gfmTable } from "micromark-extension-gfm-table";
import { gfmTaskListItem } from "micromark-extension-gfm-task-list-item";
import { combineExtensions } from "micromark-util-combine-extensions";

/** GFM without autolink literals, whose lookbehind regex breaks iOS 15 parsing. */
export default function remarkGfmSafe(this: unknown) {
  const data = (this as { data: () => Record<string, unknown> }).data();
  const micromarkExtensions = (data.micromarkExtensions as unknown[] | undefined) || ((data.micromarkExtensions = []) as unknown[]);
  const fromMarkdownExtensions = (data.fromMarkdownExtensions as unknown[] | undefined) || ((data.fromMarkdownExtensions = []) as unknown[]);
  const toMarkdownExtensions = (data.toMarkdownExtensions as unknown[] | undefined) || ((data.toMarkdownExtensions = []) as unknown[]);

  micromarkExtensions.push(
    combineExtensions([gfmFootnote(), gfmStrikethrough(), gfmTable(), gfmTaskListItem()]),
  );
  fromMarkdownExtensions.push(
    gfmFootnoteFromMarkdown(),
    gfmStrikethroughFromMarkdown(),
    gfmTableFromMarkdown(),
    gfmTaskListItemFromMarkdown(),
  );
  toMarkdownExtensions.push({
    extensions: [
      gfmFootnoteToMarkdown(),
      gfmStrikethroughToMarkdown(),
      gfmTableToMarkdown(),
      gfmTaskListItemToMarkdown(),
    ],
  });
}
