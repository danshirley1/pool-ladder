import { challengeGapText, confirmWindowText } from "@/lib/ladder/copy";
import { LADDER_RULES, type LadderRules } from "@/lib/ladder/rules";

/**
 * Site copy for /welcome and /how-it-works, ported from prototype/config.js.
 * Rule numbers come from LADDER_RULES; only rules the app implements (or the
 * prototype states as agreed) are described. Prize cycle stays "to be
 * confirmed" (OPEN_QUESTIONS #1).
 */

export type Titled = { title: string; body: string };

export type SiteCopy = {
  club: string;
  subtitle: string;
  tagline: string;
  blurb: string;
  welcome: {
    headline: string;
    lede: string;
    body: string[];
    invites: Titled[];
    joinLabel: string;
    joinFallback: string;
  };
  howItWorks: { steps: Titled[]; resultsNote: string };
  details: { when: string; entry: string; rules: string };
  prizes: { cycle: string; list: Titled[] };
};

export function siteCopy(rules: LadderRules = LADDER_RULES): SiteCopy {
  const gap = challengeGapText(rules.maxChallengeGap);
  const confirm = confirmWindowText(rules.confirmDays);

  return {
    club: "Hove Park Tavern",
    subtitle: "8-Ball ladder · play any time",
    tagline: "Challenge up. Winner takes the spot.",
    blurb:
      "This is an open-ended competition: there is no finish date. Climb the board whenever you like. Prizes are awarded each prize cycle (cycle to be confirmed) throughout the year.",
    welcome: {
      headline: "The board is open",
      lede: "A house 8-ball ladder at Hove Park Tavern. No fixture list. No end of season. Just names on a board and a table waiting.",
      body: [
        "This is not a league night and it is not a closed shop. If you can hold a cue and you can get to Hove, you can get on the ladder.",
        "Matches happen when two players agree: lunchtime, last orders, a quiet Tuesday. You pick EPA or International on the day. You pick how many frames. Then you play.",
        "The board is online and behind the bar. Prizes go out through the year. The only way to start is to put your name down and turn up.",
      ],
      invites: [
        {
          title: "Join in a minute",
          body: "Log in with your email and add your name at the foot of the board. Or ask at the bar and staff will add you.",
        },
        {
          title: "Play on your clock",
          body: "No weekly compulsory night. Challenge someone, pick a time, get on a table.",
        },
        {
          title: "Stay in the hunt",
          body: "The ladder does not finish. Prize cycles run through the year (length still to be confirmed).",
        },
      ],
      joinLabel: "Join the ladder at",
      joinFallback: "Ask at the bar to join",
    },
    howItWorks: {
      steps: [
        {
          title: "Get on the board",
          body: "Join online or ask at the bar. New players start at the foot of the ladder.",
        },
        {
          title: "Challenge up",
          body: `Challenge anyone ${gap}. Arrange it yourselves: any day, any time.`,
        },
        {
          title: "Or play right now",
          body: "Scan the QR code on the table, pick who you're playing and show them your code. They confirm on their phone and the game is set.",
        },
        {
          title: "Play the match",
          body: "Agree EPA or International on the day, plus how many frames. Then get on the table.",
        },
        {
          title: "Winner moves",
          body: "Beat someone above you and you take their place; they drop into the rung you left. Beat someone below you and the board stays as it is.",
        },
      ],
      resultsNote: `Either player reports the result. The other has ${confirm} to confirm or dispute it; if they don't answer in time it counts. Players who don't use the app have their results entered by staff.`,
    },
    details: {
      when: "Any time · players organise the match",
      entry: "Free to join",
      rules: "EPA or International · decided on the day",
    },
    prizes: {
      cycle: "Prizes each prize cycle (cycle to be confirmed)",
      list: [
        {
          title: "Top of the ladder",
          body: "Whoever sits at number one when the prize cycle ends.",
        },
        { title: "Most improved", body: "Biggest climb up the board that prize cycle." },
        { title: "Heroic fail", body: "Most games played and lost. Keep turning up." },
      ],
    },
  };
}
