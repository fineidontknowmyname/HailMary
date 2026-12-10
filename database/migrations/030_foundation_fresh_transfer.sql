-- Append a reviewed-source transfer draft without modifying existing curriculum pins.
DO $foundation_transfer$
DECLARE
  draft jsonb;
  item jsonb;
  additions jsonb := $problems$
[
  {
    "id":"ie.task.transfer.002",
    "lessonId":"ie.lesson.002",
    "transferFor":"ie.task.original.002.01",
    "title":"Battery handoff schedule",
    "problem":"Design a function for a sensor that starts with a nonnegative charge in whole units and takes the same positive charge every reporting interval. Reports require a minimum reserve. Return how many complete reports can run without dropping below reserve and how many units remain after those reports. If the starting charge already falls below reserve, return zero reports and the unchanged charge.",
    "examples":"charge 25, per report 6, reserve 4 → 3 reports and 7 units. Charge 4, per report 2, reserve 5 → 0 reports and 4 units.",
    "criteria":["Uses whole units and computes the maximum feasible report count, including an exact reserve boundary.","Preserves the original charge when no report can run and returns the remainder after the reported count.","Explains how integer division and the reserve constraint interact, and checks an exact-boundary or zero-report case."],
    "reference":"Use spendable = max(0, charge - reserve); take floor(spendable / cost); subtract count × cost from the original charge."
  },
  {
    "id":"ie.task.transfer.003",
    "lessonId":"ie.lesson.003",
    "transferFor":"ie.task.original.003.01",
    "title":"Workshop access decision",
    "problem":"Choose exactly one outcome given a member's age in whole years, their boolean safety training status, and a nonnegative count of open seats. Return training-required if untrained. Otherwise return age-restricted for under 16, waitlisted if there are zero seats, or admitted and the new seat count. Only admission may change the count. The supplied precedence is part of the contract.",
    "examples":"15, untrained, 0 → training-required, 0. 16, trained, 1 → admitted, 0.",
    "criteria":["Applies mutually exclusive rejection rules in the specified priority order.","Returns the same seat count on every rejection and decrements it exactly once on admission.","Explains the nonnegative seat invariant and verifies both a conflicting rejection and an age or capacity boundary."],
    "reference":"Check training, age, and capacity in order with unchanged seats on each rejection. Only the final branch returns seats minus one."
  },
  {
    "id":"ie.task.transfer.004",
    "lessonId":"ie.lesson.004",
    "transferFor":"ie.task.original.004.01",
    "title":"Trace a temperature streak",
    "problem":"Given a list of integer readings and a limit, return the length of the longest contiguous streak strictly above the limit. A reading equal to the limit breaks a streak. Make one pass without sorting or using a built-in maximum over derived streaks.",
    "examples":"[8,9,5,6,7,8] with limit 5 → 3. Empty list → 0.",
    "criteria":["Updates a running streak and resets it on any reading at or below the limit.","Tracks the best streak even when it reaches the end and handles an empty sequence.","States the loop invariant and traces a reset plus a boundary case."],
    "reference":"Keep current and best initially zero. Increment current above the limit, reset otherwise, and update best on each step."
  },
  {
    "id":"ie.task.transfer.005",
    "lessonId":"ie.lesson.005",
    "transferFor":"ie.task.original.005.01",
    "title":"Compose shipment quotes",
    "problem":"Write two pure functions. The first converts a positive whole weight in grams to billable 500-gram blocks, rounding up. The second uses the first to compute a quote in whole cents from weight, a nonnegative base fee, and a nonnegative per-block fee. Both reject invalid inputs using a consistent rule you specify. No function may mutate a parameter or rely on external state.",
    "examples":"501 grams, base 100 cents, 25 cents per block → 150 cents. Zero grams → invalid.",
    "criteria":["Defines separate, consistent contracts and composes the block helper rather than duplicating it.","Handles positive and exact-boundary weights and rejects invalid numbers according to the stated rule.","Explains purity and traces both an exact block boundary and an invalid input."],
    "reference":"Validate whole-number domains at the appropriate function boundary; use ceil(grams/500) in the helper, and base + blocks × rate in the quote."
  },
  {
    "id":"ie.task.transfer.006",
    "lessonId":"ie.lesson.006",
    "transferFor":"ie.task.original.006.01",
    "title":"Read alternating survey responses",
    "problem":"Given a list of response strings and a starting index of 0 or 1, return a new list selecting every second element from that index. Preserve order and duplicates. The input must stay unchanged. Use explicit indices, without slicing or reversing.",
    "examples":"[\"yes\",\"no\",\"yes\",\"skip\"] with start 0 → [\"yes\",\"yes\"]. [\"only\"] with start 1 → [].",
    "criteria":["Starts at the requested index, advances by two, and never reads outside the list.","Builds a new list in input order, retaining duplicates, with no mutation.","Explains the index bound and verifies a start beyond the last element and an ordinary traversal."],
    "reference":"Initialize an empty output and walk index = start, start + 2, and so on while index < length; append each selected element to the output."
  }
]
$problems$::jsonb;
  source_version constant text := 'foundation-slice-1.0.0';
  draft_version constant text := 'foundation-transfer-1.1.0';
  lesson_id text;
  task_id text;
  objective_id text;
  rubric_id text;
BEGIN
  SELECT manifest INTO STRICT draft FROM public.learning_programme_versions
    WHERE programme_id='independent-engineer' AND version=source_version;
  draft := draft || jsonb_build_object(
    'title','Independent Engineer V3 — First-week foundation with fresh transfer',
    'version',draft_version,'supersedes',source_version,'change','substantial',
    'publicationStatus','review-required',
    'reviewStatus','Author draft with five fresh transfer tasks for Days 2–6. Human review and publication are pending.',
    'coverage', (draft->>'coverage') || ' Five fresh transfer tasks extend the mapped Days 2–6 objectives.'
  );
  FOR item IN SELECT value FROM jsonb_array_elements(additions) LOOP
    lesson_id := item->>'lessonId';
    task_id := item->>'id';
    objective_id := lesson_id || '.objective';
    rubric_id := task_id || '.rubric';
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(draft->'tasks') AS task
      WHERE task->>'id'=item->>'transferFor' AND task->>'lessonId'=lesson_id AND task->'objectiveIds' ? objective_id) THEN
      RAISE EXCEPTION 'Fresh transfer source task does not match its objective: %', task_id;
    END IF;
    draft := jsonb_set(draft,'{lessons}',(SELECT jsonb_agg(CASE WHEN value->>'id'=lesson_id
      THEN jsonb_set(value,'{taskIds}',(value->'taskIds') || to_jsonb(task_id)) ELSE value END ORDER BY position)
      FROM jsonb_array_elements(draft->'lessons') WITH ORDINALITY AS ordered(value, position)));
    draft := jsonb_set(draft,'{objectives}',(SELECT jsonb_agg(CASE WHEN value->>'id'=objective_id
      THEN jsonb_set(value,'{taskIds}',(value->'taskIds') || to_jsonb(task_id)) || jsonb_build_object('version',draft_version)
      ELSE value END ORDER BY position) FROM jsonb_array_elements(draft->'objectives') WITH ORDINALITY AS ordered(value, position)));
    draft := jsonb_set(draft,'{tasks}',(draft->'tasks') || jsonb_build_array((item - 'criteria') || jsonb_build_object(
      'version',draft_version,'format','pseudocode','objectiveIds',jsonb_build_array(objective_id),
      'rubricId',rubric_id,'preparation',jsonb_build_array(lesson_id),
      'requirement','required','policy','controlled','releasePolicy','reviewed-source','difficulty','transfer','hints','[]'::jsonb,
      'attemptRequirements',jsonb_build_object('explanation',true,'verification',true,
        'guidance','Write your own solution. Explain your reasoning and give a normal and boundary trace.')
    )));
    draft := jsonb_set(draft,'{rubrics}',(draft->'rubrics') || jsonb_build_array(jsonb_build_object(
      'id',rubric_id,'version',draft_version,'criteria',item->'criteria',
      'levels',jsonb_build_array('Unassessed','Revise unmet criteria','Human-supported independent artifact')
    )));
    draft := jsonb_set(draft,'{placements}',(draft->'placements') || jsonb_build_array(jsonb_build_object(
      'id',task_id || '.placement','kind','review','targetId',task_id,'requirement','required',
      'why','Independent application after supported source review and delayed practice.','objectiveIds',jsonb_build_array(objective_id)
    )));
  END LOOP;
  INSERT INTO public.learning_programme_versions(programme_id,version,manifest) VALUES ('independent-engineer',draft_version,draft);
  INSERT INTO public.learning_course_assets(id,kind,payload) VALUES (
    '669b9ea4-9148-440a-b148-ca417981a0d8','programme',
    jsonb_build_object('title',draft->>'title','sourceProgrammeId','independent-engineer','sourceVersion',draft_version)
  );
END
$foundation_transfer$;
