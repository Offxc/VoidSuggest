import { withBase } from "@/shared/base";
import Link from "next/link";
import type { SiteDto, ViewerDto } from "@/shared/types";
import { loginUrl } from "@/server/current";
import { Icon } from "./icons";

export function NewSuggestionButton({ viewer, site }: { viewer: ViewerDto | null; site: SiteDto }) {
  if (!viewer) {
    return (
      <a className="btn" href={withBase(loginUrl("/new"))}>
        <Icon name="plus" />
        Sign in to suggest
      </a>
    );
  }
  if (!viewer.isOwner && !site.submissionsOpen) {
    return (
      <button type="button" className="btn" disabled title="New suggestions are paused right now">
        Suggestions paused
      </button>
    );
  }
  // Someone not in the Discord yet goes to the form's page, which asks them to join.
  if (viewer.participationMessage && viewer.participationCode !== "not_member") {
    return (
      <button type="button" className="btn" disabled title={viewer.participationMessage}>
        <Icon name="plus" />
        Suggest something
      </button>
    );
  }
  return (
    <Link className="btn" href="/new">
      <Icon name="plus" />
      Suggest something
    </Link>
  );
}
