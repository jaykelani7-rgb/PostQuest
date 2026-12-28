# PostQuest: getting more builders to share their work

Research and experiment brief for hackathon organizers

## Recommendation

Invite participants to share **one specific change with one other builder**. Make it
clear that a failed test, a design decision, or a tiny win counts. Give them an
editable draft and let them choose whether and where to publish. The main outcome
is more people voluntarily sharing something useful, not a small group producing
more posts.

The evidence below comes from social platforms, motivation research, and adjacent
settings. None of these studies tested PostQuest. The proposed features and event
prompts are hypotheses, not proven effects on hackathon participants.

## Where people get stuck

### 1. “I’ll do it later.” Make the timing specific.

Fogg’s behavior model [1] describes behavior as a convergence of motivation,
ability, and a prompt. A generic reminder to “post more” still leaves the writer
to find a topic and time. Gollwitzer and Sheeran [2] describe a review of 94
studies in which plans linking an opportunity to an action improved goal
attainment on average. Those studies covered many goals, not specifically posting.

**Application:** Pair a starter with a moment that has already happened. After a
successful test, ask “What finally worked after a few tries?” At a team check-in,
invite a repeatable plan: “When our demo ends, I’ll write one sentence about the
first question we get.” Let participants choose their own cue.

### 2. “Does this count?” Show the range of acceptable contributions.

Matias [3] randomized rule announcements across 2,190 online science discussions.
Newcomer participation rates increased by 70% on average when the rules were
visible. This was a moderation intervention in a specific community, not a test of
writing examples or a predicted lift for hackathons. It suggests that first-timers
may care about more than the mechanics of posting.

**Application:** State the event’s real expectations. Show examples of an
imperfect prototype and a solved bug alongside a successful demo. Label examples
as examples. Do not invent popular posts, likes, or activity counts.

### 3. “What if people judge it?” Separate drafting from publishing.

Das and Kramer [4] studied 3.9 million Facebook users over 17 days. About 71%
held back at least one post or comment by the study’s measure. This does not mean
71% of drafts were abandoned. Audience-related factors were associated with
holding back, but the study cannot reveal why an individual chose not to post.

**Application:** Ask the writer to imagine a teammate who missed the last hour.
Let them preview the finished text without signing in, attaching an identity, or
choosing a platform. Make editing and walking away easy. Treat a decision to keep
something private as a legitimate outcome.

### 4. “Everyone else looks finished.” Protect the writer’s own voice.

Bailey and colleagues [5] found a relationship between authentic self-expression
and life satisfaction among 10,560 Facebook users. Their longitudinal experiment
also found more favorable mood during authentic rather than idealized posting
within participants. This is not evidence that posting more often improves mood.
Ryan and Deci’s work on self-determination [6] highlights autonomy, competence,
and relatedness as important for motivation.

**Application:** Offer multiple story angles, celebrate a small piece of progress,
and keep suggestions editable. A writer can thank a teammate or ask for help.
Avoid mandatory streaks, public rankings, and invented claims about impact.

### 5. “Who would care?” Give someone else a reason to read.

Berger and Milkman [7] found that practical value, unexpectedness, and interest
were associated with articles being shared. Their experiments also explored how
emotional activation influences transmission. News articles being forwarded are
different from original hackathon posts being written; these results inform
content choices, not predictions of reach.

**Application:** Replace “Made progress today” with a concrete before-and-after:
“Our timer kept resetting. We were starting a new one on every render. Check the
cleanup function first.” Ask a genuine question only when a reply would help.
Do not manufacture conflict, panic, or false urgency for attention.

## A practical rollout

- **Kickoff:** Tell participants, “An unfinished idea counts. What are you trying
  to change, and for whom?” Include a short link to the writing tool.
- **Midpoint:** Invite a 60-second writing break after a check-in, not during a
  coding sprint. Show the bug example. Offer a private team channel for anyone
  who would rather share with a smaller audience.
- **Demo:** Ask what changed after someone else tried the build. Prompt a specific
  request for feedback. Check for private links and teammate consent before posting.
- **Afterward:** Ask volunteers to reply to a first-time poster with a useful
  question or a related fix. Do not require reciprocal likes or public posting to
  qualify for a prize.

## How to learn whether this works

Start with a small, consent-based pilot. Ask both people who shared and people
who chose not to about the last moment they hesitated. Do not collect draft text.
Then test one change per event or comparable group.

1. **Test the prompt.** Randomly assign teams to a generic invitation or the
   specific “What finally worked?” invitation at the same check-in. Use the same
   channel and tool for both. Assign by team to reduce spillover.
2. **Test confidence.** In a separate pilot, compare an editable blank draft with
   an editable guided draft. Keep the privacy notice and opt-out in both. Ask
   “Does this sound like you?” and “Did you feel pressured to share?”
3. **Test follow-through.** Compare a general end-of-day reminder with an
   optional self-chosen if–then cue. Measure a second voluntary update rather
   than raw post volume.

**Primary measure:** proportion of consenting participants who report sharing at
least one build update during the event. Report response rates and missing data
by group. Inspect first-time posters separately. Use an optional anonymous survey;
do not require public handles, screenshots, or links.

**Secondary measures:** repeat sharing, useful replies, time to a draft the writer
likes, and confidence that the post is accurate. Track pressure and regret as
guardrails. A copied post, downloaded image, or opened social composer is not a
published post. The connected app counts these actions by anonymous browser ID.
Drafts persist in browser storage. Optional Sarvam tools process only the inputs
a writer chooses to send. The event log excludes the submitted content.

Decide the smallest meaningful difference and sample size before comparing
groups. Account for assignment by team. Report absolute rates and uncertainty,
not just relative lift. Treat small pilots as usability feedback, not proof.

## Sources

1. BJ Fogg. [Fogg Behavior Model](https://www.behaviormodel.org/). Design framework.
2. Peter M. Gollwitzer & Paschal Sheeran. [Implementation Intentions](https://www.cancercontrol.cancer.gov/sites/default/files/2020-06/goal_intent_attain.pdf). Research overview, including their 2006 meta-analysis.
3. J. Nathan Matias (2019). [Preventing harassment and increasing group participation through social norms in 2,190 online science discussions](https://doi.org/10.1073/pnas.1813486116). PNAS.
4. Sauvik Das & Adam D. I. Kramer (2013). [Self-Censorship on Facebook](https://research.facebook.com/publications/self-censorship-on-facebook/). ICWSM.
5. Erica R. Bailey et al. (2020). [Authentic self-expression on social media is associated with greater subjective well-being](https://www.nature.com/articles/s41467-020-18539-w). Nature Communications.
6. Richard M. Ryan & Edward L. Deci (2000). [Self-Determination Theory and the Facilitation of Intrinsic Motivation, Social Development, and Well-Being](https://selfdeterminationtheory.org/SDT/documents/2000_RyanDeci_SDT.pdf). American Psychologist.
7. Jonah Berger & Katherine L. Milkman (2012). [What Makes Online Content Viral?](https://jonahberger.com/wp-content/uploads/2013/02/ViralityB.pdf). Journal of Marketing Research.
