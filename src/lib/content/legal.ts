/**
 * Terms of use and Privacy policy copy, from Grok's draft (29 Nov 2026, not lawyer-reviewed).
 * Wording to be fine-tuned later; keep the meaning when editing.
 */

/** A paragraph, or a bulleted list. */
export type LegalBlock = string | { list: string[] };
export type LegalSection = { heading: string; blocks: LegalBlock[] };
export type LegalDoc = { intro: LegalBlock[]; sections: LegalSection[] };

export const LEGAL_LAST_UPDATED = "29 November 2026";

export const TERMS: LegalDoc = {
  intro: [
    "These terms cover the Hove Park Tavern 8-ball ladder and this website. By creating an account, joining the ladder, or using the site, you agree to them. If you do not agree, do not join.",
  ],
  sections: [
    {
      heading: "Who we are",
      blocks: [
        'The ladder is a house competition run by Hove Park Tavern ("the pub", "we", "us"). Questions about the ladder or these terms: ask at the bar.',
      ],
    },
    {
      heading: "The ladder",
      blocks: [
        "The ladder is an informal, open-ended 8-ball competition. There is no fixture list and no end of season. New players start at the bottom. How challenges, results, forfeits, inactivity and prizes work is described on How it works, including any values still marked as to be confirmed. Those rules form part of these terms. We may change the rules. The current rules on How it works apply.",
      ],
    },
    {
      heading: "Your account",
      blocks: [
        "You log in with an email link. There is no password. Keep that email account secure, and do not let anyone else use your login. You must give a name you are happy to have shown on the ladder. Do not use someone else's name, an offensive name, or a name that pretends you are staff or the pub. We may ask you to change a name, or change it ourselves.",
        "Staff can also add a player at the bar. That player is still on the ladder under these terms.",
      ],
    },
    {
      heading: "Playing and reporting",
      blocks: [
        "Arrange matches between yourselves and play them at the pub. Report results honestly. Your opponent may confirm or dispute a reported result. If they do not respond in time, the result may stand as described in the rules. Staff may void or adjust a result, including after it has been confirmed, where they believe it is wrong or the rules were not followed. For the ladder, a staff decision on a result, dispute or forfeit is final.",
      ],
    },
    {
      heading: "Your name on the board",
      blocks: [
        "Joining the ladder means your name, position and results are shown on the board. That includes the screen in the pub and other people using the site. Our Privacy policy explains what else we keep.",
      ],
    },
    {
      heading: "Conduct",
      blocks: [
        "You must follow the pub's own rules while you are in the venue, including who may be on the premises. Play fairly and treat other players and staff with respect. Do not try to get around the login, the board, or anyone else's account. Do not misuse the site.",
      ],
    },
    {
      heading: "Prizes",
      blocks: [
        "Prize cycles and what is awarded may change and may still be to be confirmed. We do not guarantee any prize, and a prize may be withheld if we reasonably believe the rules were broken or a result was wrong.",
      ],
    },
    {
      heading: "Suspension and removal",
      blocks: [
        "We may suspend or remove a player, or close an account, if we reasonably believe these terms, the ladder rules, or the pub's rules have been broken, or to protect the ladder or other players. Ask at the bar if you want to leave the ladder or have your name taken off.",
      ],
    },
    {
      heading: "The website",
      blocks: [
        "We provide the site as a way to run the ladder. It may be unavailable, slow, or contain mistakes from time to time, and we may change or withdraw features. We are not responsible for losses that were not foreseeable, or for something that was not our fault. Nothing in these terms limits or excludes liability for death or personal injury caused by our negligence, for fraud or fraudulent misrepresentation, or for anything else that cannot be limited or excluded under English law.",
      ],
    },
    {
      heading: "Changes to these terms",
      blocks: [
        "We may update these terms. The date at the top of this page will change. If you continue to use the ladder after a change, the new terms apply. If a change is significant, we will also try to let you know, for example by a note on the site.",
      ],
    },
    {
      heading: "Contact",
      blocks: ["Ask at the bar at Hove Park Tavern."],
    },
    {
      heading: "Law",
      blocks: [
        "These terms are governed by the law of England and Wales. The courts of England and Wales have jurisdiction, without affecting any rights you have as a consumer to bring a claim in your local courts where the law allows.",
      ],
    },
  ],
};

export const PRIVACY: LegalDoc = {
  intro: [
    "This policy explains what personal information the Hove Park Tavern 8-ball ladder collects, why, who sees it, and the choices you have. It covers this website and the ladder board, including the screen in the pub.",
  ],
  sections: [
    {
      heading: "Who is responsible",
      blocks: [
        "Hove Park Tavern runs the ladder and is responsible for the personal information described here. Questions or requests about your information: ask at the bar.",
      ],
    },
    {
      heading: "Information we collect",
      blocks: [
        {
          list: [
            "Account. Your email address, and the dates you sign in. We email you a link to log in. There is no password.",
            "Ladder profile. The name you choose to show on the board, the date you joined, whether your place is active, your position, and when you last played.",
            "Ladder activity. Challenges, matches, frame scores, who reported, confirmed, disputed or conceded a result, forfeits, and the history of how the board changed. Staff may also record that they voided or adjusted a result.",
            "Messages we send you. Records of ladder emails and reminders we plan to send or have sent, such as a challenge, a result to confirm, or an inactivity warning, including whether sending failed.",
            "Players added by staff. If staff add you at the bar, we store the name they give and the ladder activity above. That player may not have an email login.",
            "Staff. If you are a member of staff on the site, we store that, your staff role, and a log of staff actions such as changing a role or a result.",
          ],
        },
        "We do not ask for your phone number, date of birth, payment details, or a profile photo.",
      ],
    },
    {
      heading: "Why we use it",
      blocks: [
        {
          list: [
            "To create and secure your login, and to send you the email link you asked for.",
            "To put you on the ladder, show the board, run challenges and results, apply the rules, and work out prize standings.",
            "To email you about your challenges, results and the ladder (for example a reminder that a challenge or a result needs a response, or that you may drop places if you have not played).",
            "So staff can run the ladder, including adding players, handling disputes, and voiding or adjusting results.",
            "To keep the site working and secure.",
          ],
        },
        "We use this information because it is needed to run the ladder you have joined, and because the pub has a legitimate interest in running a fair house competition. We do not send marketing email.",
      ],
    },
    {
      heading: "Who can see your name and results",
      blocks: [
        "Your display name, position and results are part of the ladder. They are shown on the screen in the pub and to people using the site. Your email address is not shown on the board or the pub screen. Staff can see your email and sign-in information in order to run the ladder.",
      ],
    },
    {
      heading: "Who we share it with",
      blocks: [
        "We use a hosting and database provider, Supabase, to store the ladder and to send login emails. They process that information for us. We do not sell your information. We may share it if the law requires us to, or to protect the pub, the ladder, or other people.",
      ],
    },
    {
      heading: "Cookies",
      blocks: [
        "We use a cookie that is needed to keep you logged in. We do not use advertising or analytics cookies.",
      ],
    },
    {
      heading: "How long we keep it",
      blocks: [
        "We keep your account, name and ladder history while you are on the ladder and while we still run the competition, so the board and past results stay accurate. Staff action logs are kept to show why a change was made. If you leave, we will take your name off the live board when you ask. We may keep a record of past matches so other players' history still makes sense.",
      ],
    },
    {
      heading: "Your choices and rights",
      blocks: [
        "You can ask at the bar to:",
        {
          list: [
            "see the information we hold about you",
            "correct your name or other information that is wrong",
            "take your name off the ladder, or close your account",
            "object to, or ask us to limit, how we use your information",
          ],
        },
        "You can also complain to the Information Commissioner's Office (ico.org.uk) if you are unhappy with how we have used your information.",
      ],
    },
    {
      heading: "Children",
      blocks: [
        "The ladder is a house competition at the pub. You must follow the pub's own rules about who may be in the venue.",
      ],
    },
    {
      heading: "Changes to this policy",
      blocks: [
        "We may update this policy. The date at the top of this page will change. If a change is significant, we will also try to let you know, for example by a note on the site.",
      ],
    },
  ],
};
