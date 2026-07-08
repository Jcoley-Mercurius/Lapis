import type { LeadStatus, OutreachChannel } from "@/types";

export const STATUS_STYLES: Record<LeadStatus, { pill: string; dot: string }> = {
  new:               { pill: "bg-stone-500/15 text-stone-300  border-stone-600/25",  dot: "bg-stone-400"   },
  contacted:         { pill: "bg-amber-500/15  text-amber-300  border-amber-600/25",  dot: "bg-amber-400"   },
  responded:         { pill: "bg-cyan-500/15   text-cyan-300   border-cyan-600/25",   dot: "bg-cyan-400"    },
  meeting_scheduled: { pill: "bg-violet-500/15 text-violet-300 border-violet-600/25", dot: "bg-violet-400"  },
  proposal_sent:     { pill: "bg-orange-500/15 text-orange-300 border-orange-600/25", dot: "bg-orange-400"  },
  closed_won:        { pill: "bg-emerald-500/15 text-emerald-300 border-emerald-600/25", dot: "bg-emerald-400" },
  closed_lost:       { pill: "bg-rose-500/15   text-rose-300   border-rose-600/25",   dot: "bg-rose-400"    },
  nurture:           { pill: "bg-yellow-500/15 text-yellow-300 border-yellow-600/25", dot: "bg-yellow-400"  },
};

export const STATUS_LABELS: Record<LeadStatus, string> = {
  new:               "New",
  contacted:         "Contacted",
  responded:         "Responded",
  meeting_scheduled: "Meeting Set",
  proposal_sent:     "Proposal Sent",
  closed_won:        "Won ✓",
  closed_lost:       "Lost",
  nurture:           "Nurture",
};

export const CHANNEL_LABELS: Record<OutreachChannel, string> = {
  email:    "Email",
  linkedin: "LinkedIn",
  phone:    "Phone",
  referral: "Referral",
  other:    "Other",
};

export const CHANNEL_STYLES: Record<OutreachChannel, string> = {
  email:    "text-amber-400",
  linkedin: "text-blue-400",
  phone:    "text-emerald-400",
  referral: "text-violet-400",
  other:    "text-stone-400",
};

export const ALL_STATUSES: LeadStatus[] = [
  "new", "contacted", "responded", "meeting_scheduled",
  "proposal_sent", "closed_won", "closed_lost", "nurture",
];

export const FILTER_TABS: { label: string; value: string }[] = [
  { label: "All",         value: "all"               },
  { label: "New",         value: "new"               },
  { label: "Contacted",   value: "contacted"         },
  { label: "Responded",   value: "responded"         },
  { label: "Meeting Set", value: "meeting_scheduled" },
  { label: "Won",         value: "closed_won"        },
];
