-- Optional asynchronous project rooms. No public feed, expert status or learner credit.
CREATE TABLE public.learning_community_moderators (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,active boolean NOT NULL DEFAULT false,
 confirmed_at timestamptz NOT NULL DEFAULT now(),available_until timestamptz NOT NULL CHECK(available_until>confirmed_at AND available_until<=confirmed_at+interval '7 days'),weekly_hours integer NOT NULL CHECK(weekly_hours BETWEEN 1 AND 40),
 max_open_rooms integer NOT NULL CHECK(max_open_rooms BETWEEN 1 AND 50)
);
CREATE TABLE public.learning_community_rooms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 project_id uuid NOT NULL REFERENCES public.learning_project_links(project_id) ON DELETE CASCADE,
 revision bigint NOT NULL DEFAULT 1,status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed','restricted','withdrawn')),
 snapshot jsonb NOT NULL,invite_hash text,invite_expires_at timestamptz,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(octet_length(snapshot::text)<25000),CHECK(invite_hash IS NULL OR invite_hash ~ '^[a-f0-9]{64}$')
);
CREATE UNIQUE INDEX learning_community_one_open_project ON public.learning_community_rooms(owner_id,project_id) WHERE status='open';
CREATE TABLE public.learning_community_members (
 room_id uuid NOT NULL REFERENCES public.learning_community_rooms(id) ON DELETE CASCADE,user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 alias text NOT NULL CHECK(length(alias) BETWEEN 2 AND 50),role text NOT NULL CHECK(role IN ('peer','collaborator','mentor')),
 status text NOT NULL CHECK(status IN ('requested','active','declined','revoked','left')),consented_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(room_id,user_id)
);
CREATE TABLE public.learning_community_notes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),room_id uuid NOT NULL REFERENCES public.learning_community_rooms(id) ON DELETE CASCADE,
 author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,kind text NOT NULL CHECK(kind IN ('peer-feedback','collaboration-note','mentorship-note')),
 based_on_revision bigint NOT NULL,body text NOT NULL CHECK(length(body)<=4000),hidden boolean NOT NULL DEFAULT false,removed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE public.learning_community_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),room_id uuid NOT NULL REFERENCES public.learning_community_rooms(id) ON DELETE CASCADE,
 note_id uuid REFERENCES public.learning_community_notes(id) ON DELETE SET NULL,reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 reason text NOT NULL CHECK(reason IN ('privacy','abuse','unsafe','other')),note text NOT NULL CHECK(length(note)<=1000),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','resolved')),outcome text CHECK(outcome IN ('dismiss','hide-note','restrict-room')),
 moderator_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,moderator_note text CHECK(length(moderator_note)<=1500),resolved_at timestamptz,created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE public.learning_community_receipts (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,request_id uuid NOT NULL,fingerprint text NOT NULL,response jsonb NOT NULL,PRIMARY KEY(user_id,request_id)
);
ALTER TABLE public.learning_community_moderators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_community_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_community_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_community_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_community_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_community_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learning_community_moderators,public.learning_community_rooms,public.learning_community_members,public.learning_community_notes,public.learning_community_reports,public.learning_community_receipts FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.learning_community_moderators,public.learning_community_rooms,public.learning_community_members,public.learning_community_notes,public.learning_community_reports,public.learning_community_receipts TO service_role;

CREATE FUNCTION public.community_available() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.learning_community_moderators WHERE active AND available_until>now() AND confirmed_at<=now());
$$;

CREATE FUNCTION public.community_snapshot(p_user uuid,p_project uuid,p_revision bigint,p_artifacts jsonb,p_question text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.learning_project_links; result jsonb;
BEGIN
 SELECT * INTO p FROM public.learning_project_links WHERE project_id=p_project AND user_id=p_user FOR SHARE;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Private course project not found.';END IF;
 IF p.revision<>p_revision THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Private project changed. Refresh the sharing preview before continuing.';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.learning_programme_versions v CROSS JOIN LATERAL jsonb_array_elements(v.manifest->'tasks') t WHERE v.programme_id=p.source->>'programmeId' AND v.version=p.source->>'version' AND t->>'id'=p.source->>'taskId' AND t->>'policy'='practice' AND coalesce(t->>'transferFor','')='' AND (t->>'format'='project' OR EXISTS(SELECT 1 FROM jsonb_array_elements(v.manifest->'lessons') l WHERE l->>'id'=t->>'lessonId' AND l->>'unitKind'='case'))) THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Only permitted project practice can be shared; controlled tasks and transfers cannot.';END IF;
 IF jsonb_typeof(p_artifacts) IS DISTINCT FROM 'array' OR length(trim(p_question))<10 OR length(p_question)>3000 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Review the selected artifacts and sharing question.';END IF;
 IF jsonb_array_length(p_artifacts)>10 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_artifacts) a WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p.state->'artifacts') allowed WHERE allowed=a)) THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Choose only artifact links from your current project evidence.';END IF;
 result=jsonb_build_object('title',p.source->>'title','brief',p.source->>'brief','programmeId',p.source->>'programmeId','version',p.source->>'version','taskId',p.source->>'taskId','rubric',p.source->'rubric','artifacts',p_artifacts,'question',p_question,'projectRevision',p_revision);
 IF octet_length(result::text)>=25000 THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Reduce the sharing snapshot size.';END IF;
 RETURN result;
END $$;

CREATE FUNCTION public.community_action(p_user uuid,p_request uuid,p_fingerprint text,p_action text,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.learning_community_rooms;m public.learning_community_members;n public.learning_community_notes;rep public.learning_community_reports;receipt public.learning_community_receipts;response jsonb;shared jsonb;capacity bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('community-request:'||p_user::text||':'||p_request::text,0));
 SELECT * INTO receipt FROM public.learning_community_receipts WHERE user_id=p_user AND request_id=p_request;
 IF FOUND THEN IF receipt.fingerprint<>p_fingerprint THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Request identifier already used for different community work.';END IF;RETURN receipt.response;END IF;
 IF p_action IN ('create','share','invite','join','post') OR (p_action='member' AND p_payload->>'decision'='approve') THEN
  IF NOT public.community_available() THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Community participation is paused until moderator availability is renewed.';END IF;
 END IF;
 IF p_action='create' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('community-room-capacity',0));
  SELECT coalesce(sum(max_open_rooms),0) INTO capacity FROM public.learning_community_moderators WHERE active AND available_until>now() AND confirmed_at<=now();
  IF (SELECT count(*) FROM public.learning_community_rooms WHERE status='open')>=capacity THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Community moderation capacity is currently full.';END IF;
  IF (SELECT count(*) FROM public.learning_community_rooms WHERE owner_id=p_user AND created_at>now()-interval '1 day')>=3 THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Keep at most three new rooms per day.';END IF;
  IF EXISTS(SELECT 1 FROM public.learning_community_rooms WHERE owner_id=p_user AND project_id=(p_payload->>'projectId')::uuid AND status='open') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This project already has an open review room.';END IF;
  shared=public.community_snapshot(p_user,(p_payload->>'projectId')::uuid,(p_payload->>'projectRevision')::bigint,p_payload->'artifacts',p_payload->>'question');
  INSERT INTO public.learning_community_rooms(owner_id,project_id,snapshot) VALUES(p_user,(p_payload->>'projectId')::uuid,shared) RETURNING * INTO r;
  response=jsonb_build_object('roomId',r.id,'revision',r.revision);
 ELSE
  SELECT * INTO r FROM public.learning_community_rooms WHERE id=(p_payload->>'roomId')::uuid FOR UPDATE;
  IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Room not found.';END IF;
  SELECT * INTO m FROM public.learning_community_members WHERE room_id=r.id AND user_id=p_user;
  IF p_action IN ('share','invite','member','close','erase') THEN
   IF r.owner_id<>p_user THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Owned room not found.';END IF;
   IF p_action IN ('share','invite','close','erase') AND (p_payload->>'revision')::bigint IS DISTINCT FROM r.revision THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Shared snapshot changed. Keep your draft and reload the room.';END IF;
  END IF;
  IF (p_action IN ('share','invite','post','join') OR (p_action='member' AND p_payload->>'decision'='approve')) AND r.status<>'open' THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This room is closed or restricted. Self-study and private project work remain available.';END IF;
  IF p_action='share' THEN
   IF (p_payload->>'projectId')::uuid<>r.project_id THEN RAISE SQLSTATE 'PT400' USING MESSAGE='A room cannot switch to a different project.';END IF;
   shared=public.community_snapshot(p_user,r.project_id,(p_payload->>'projectRevision')::bigint,p_payload->'artifacts',p_payload->>'question');
   UPDATE public.learning_community_rooms SET snapshot=shared,revision=revision+1 WHERE id=r.id RETURNING * INTO r;
  ELSIF p_action='invite' THEN
   IF p_payload->>'inviteHash' IS NULL OR p_payload->>'inviteHash' !~ '^[a-f0-9]{64}$' THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Use a fresh random invitation code.';END IF;
   UPDATE public.learning_community_rooms SET invite_hash=p_payload->>'inviteHash',invite_expires_at=clock_timestamp()+interval '7 days' WHERE id=r.id;
  ELSIF p_action='join' THEN
   IF r.owner_id=p_user OR r.invite_hash IS NULL OR r.invite_hash IS DISTINCT FROM p_payload->>'inviteHash' OR r.invite_expires_at<clock_timestamp() THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Invitation unavailable. Ask the owner for a current code.';END IF;
   IF m.status IN ('revoked','declined','requested','active') THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This request is already pending, approved or declined by the owner.';END IF;
   IF (SELECT count(*) FROM public.learning_community_members WHERE user_id=p_user AND status='requested')>=5 THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Resolve existing join requests before requesting more rooms.';END IF;
   INSERT INTO public.learning_community_members(room_id,user_id,alias,role,status) VALUES(r.id,p_user,p_payload->>'alias',p_payload->>'role','requested') ON CONFLICT(room_id,user_id) DO UPDATE SET alias=excluded.alias,role=excluded.role,status='requested',consented_at=clock_timestamp();
  ELSIF p_action='member' THEN
   SELECT * INTO m FROM public.learning_community_members WHERE room_id=r.id AND user_id=(p_payload->>'userId')::uuid FOR UPDATE;
   IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Participant request not found.';END IF;
   IF p_payload->>'decision'='approve' THEN
    IF m.status<>'requested' THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Only a current consenting join request can be approved.';END IF;
    IF (SELECT count(*) FROM public.learning_community_members WHERE room_id=r.id AND status='active')>=10 THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Room participant capacity is full.';END IF;
    UPDATE public.learning_community_members SET status='active' WHERE room_id=r.id AND user_id=m.user_id;
   ELSIF p_payload->>'decision' IN ('revoke','decline') THEN UPDATE public.learning_community_members SET status=CASE WHEN p_payload->>'decision'='revoke' THEN 'revoked' ELSE 'declined' END WHERE room_id=r.id AND user_id=m.user_id;
   ELSE RAISE SQLSTATE 'PT400' USING MESSAGE='Unknown participant decision.';END IF;
  ELSIF p_action='post' THEN
   IF r.owner_id<>p_user AND m.status IS DISTINCT FROM 'active' THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Owner approval is required before posting.';END IF;
   IF (p_payload->>'revision')::bigint IS DISTINCT FROM r.revision THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Comment on the current snapshot after reviewing the changed sharing preview.';END IF;
   IF p_payload->>'kind'='mentorship-note' AND r.owner_id<>p_user AND m.role IS DISTINCT FROM 'mentor' THEN RAISE SQLSTATE 'PT403' USING MESSAGE='Use the participation role you requested. Mentor labels remain unverified.';END IF;
   IF (SELECT count(*) FROM public.learning_community_notes WHERE room_id=r.id)>=100 OR (SELECT count(*) FROM public.learning_community_notes WHERE room_id=r.id AND author_id=p_user)>=25 THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This bounded room has reached its discussion limit.';END IF;
   INSERT INTO public.learning_community_notes(room_id,author_id,kind,based_on_revision,body) VALUES(r.id,p_user,p_payload->>'kind',r.revision,p_payload->>'body') RETURNING * INTO n;
   response=jsonb_build_object('roomId',r.id,'noteId',n.id);
  ELSIF p_action='remove-note' THEN
   UPDATE public.learning_community_notes SET body='',removed_at=clock_timestamp() WHERE id=(p_payload->>'noteId')::uuid AND room_id=r.id AND author_id=p_user;
   IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Own note not found.';END IF;
  ELSIF p_action='leave' THEN
   IF m.user_id IS NULL THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Participation not found.';END IF;
   UPDATE public.learning_community_members SET status=CASE WHEN status IN ('revoked','declined') THEN status ELSE 'left' END,alias='Withdrawn participant' WHERE room_id=r.id AND user_id=p_user;
   UPDATE public.learning_community_notes SET body='',removed_at=clock_timestamp() WHERE room_id=r.id AND author_id=p_user;
  ELSIF p_action='close' THEN
   IF r.status='withdrawn' THEN RAISE SQLSTATE 'PT409' USING MESSAGE='The shared copy was erased and cannot be reopened.';END IF;
   UPDATE public.learning_community_rooms SET status='closed',invite_hash=NULL,invite_expires_at=NULL WHERE id=r.id;
  ELSIF p_action='erase' THEN
   UPDATE public.learning_community_rooms SET status='withdrawn',snapshot='{}',invite_hash=NULL,invite_expires_at=NULL WHERE id=r.id;
   UPDATE public.learning_community_notes SET body='',removed_at=clock_timestamp() WHERE room_id=r.id;
   UPDATE public.learning_community_members SET status='revoked',alias='Withdrawn participant' WHERE room_id=r.id;
  ELSIF p_action='report' THEN
   IF r.owner_id<>p_user AND m.user_id IS NULL THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Reportable room not found.';END IF;
   IF p_payload->>'noteId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.learning_community_notes WHERE room_id=r.id AND id=(p_payload->>'noteId')::uuid) THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Reportable note not found.';END IF;
   IF (SELECT count(*) FROM public.learning_community_reports WHERE reporter_id=p_user AND created_at>now()-interval '1 day')>=10 THEN RAISE SQLSTATE 'PT409' USING MESSAGE='Report limit reached; use the existing case for follow-up.';END IF;
   INSERT INTO public.learning_community_reports(room_id,note_id,reporter_id,reason,note) VALUES(r.id,(p_payload->>'noteId')::uuid,p_user,p_payload->>'reason',p_payload->>'note') RETURNING * INTO rep;
   response=jsonb_build_object('roomId',r.id,'reportId',rep.id);
  ELSIF p_action='moderate' THEN
   IF NOT EXISTS(SELECT 1 FROM public.learning_community_moderators WHERE user_id=p_user AND active) THEN RAISE SQLSTATE 'PT403' USING MESSAGE='A separately provisioned community moderator is required.';END IF;
   SELECT * INTO rep FROM public.learning_community_reports WHERE id=(p_payload->>'reportId')::uuid AND room_id=r.id FOR UPDATE;
   IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Report not found.';END IF;
   IF rep.status<>'pending' THEN RAISE SQLSTATE 'PT409' USING MESSAGE='This report is already resolved.';END IF;
   IF p_payload->>'outcome'='hide-note' THEN
    IF rep.note_id IS NULL THEN RAISE SQLSTATE 'PT400' USING MESSAGE='This report does not identify a note.';END IF;
    UPDATE public.learning_community_notes SET hidden=true WHERE id=rep.note_id;
   ELSIF p_payload->>'outcome'='restrict-room' THEN UPDATE public.learning_community_rooms SET status='restricted',invite_hash=NULL,invite_expires_at=NULL WHERE id=r.id;
   ELSIF p_payload->>'outcome'<>'dismiss' THEN RAISE SQLSTATE 'PT400' USING MESSAGE='Unknown moderation outcome.';END IF;
   UPDATE public.learning_community_reports SET status='resolved',outcome=p_payload->>'outcome',moderator_id=p_user,moderator_note=p_payload->>'note',resolved_at=clock_timestamp() WHERE id=rep.id;
  ELSE RAISE SQLSTATE 'PT400' USING MESSAGE='Unknown community action.';END IF;
  response=coalesce(response,jsonb_build_object('roomId',r.id,'revision',r.revision));
 END IF;
 -- Receipt markers never retain shared text, artifact URLs or raw invitation codes.
 INSERT INTO public.learning_community_receipts VALUES(p_user,p_request,p_fingerprint,response);
 RETURN response;
END $$;

CREATE FUNCTION public.community_view(p_user uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('moderator',EXISTS(SELECT 1 FROM public.learning_community_moderators WHERE user_id=p_user AND active),
 'rooms',coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'owner',r.owner_id=p_user,'revision',r.revision,'status',r.status,
 'title',CASE WHEN access.visible THEN r.snapshot->>'title' ELSE 'Private project room' END,'snapshot',CASE WHEN access.visible THEN r.snapshot ELSE NULL END,
 'projectId',CASE WHEN r.owner_id=p_user THEN r.project_id ELSE NULL END,'inviteExpiresAt',CASE WHEN r.owner_id=p_user THEN r.invite_expires_at ELSE NULL END,
 'members',coalesce((SELECT jsonb_agg(jsonb_build_object('userId',m.user_id,'alias',m.alias,'role',m.role,'status',m.status)) FROM public.learning_community_members m WHERE m.room_id=r.id AND (r.owner_id=p_user OR m.user_id=p_user)),'[]'::jsonb),
 'notes',CASE WHEN access.visible THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',n.id,'alias',CASE WHEN n.author_id=r.owner_id THEN 'Project owner' ELSE coalesce(m.alias,'Withdrawn participant') END,'kind',n.kind,'revision',n.based_on_revision,'body',CASE WHEN NOT n.hidden AND n.removed_at IS NULL THEN n.body ELSE NULL END,'hidden',n.hidden,'removed',n.removed_at IS NOT NULL,'canRemove',n.author_id=p_user,'createdAt',n.created_at) ORDER BY n.created_at) FROM public.learning_community_notes n LEFT JOIN public.learning_community_members m ON m.room_id=n.room_id AND m.user_id=n.author_id WHERE n.room_id=r.id),'[]'::jsonb) ELSE '[]'::jsonb END) ORDER BY r.created_at DESC)
 FROM public.learning_community_rooms r CROSS JOIN LATERAL (SELECT (r.owner_id=p_user AND r.status IN ('open','closed')) OR (r.status='open' AND EXISTS(SELECT 1 FROM public.learning_community_members m WHERE m.room_id=r.id AND m.user_id=p_user AND m.status='active')) visible) access
 WHERE r.owner_id=p_user OR EXISTS(SELECT 1 FROM public.learning_community_members m WHERE m.room_id=r.id AND m.user_id=p_user)),'[]'::jsonb),
 'reports',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'roomId',room_id,'status',status,'outcome',outcome,'note',moderator_note) ORDER BY created_at DESC) FROM public.learning_community_reports WHERE reporter_id=p_user),'[]'::jsonb));
$$;

CREATE FUNCTION public.community_queue(p_user uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.learning_community_moderators WHERE user_id=p_user AND active) THEN RAISE SQLSTATE 'PT403' USING MESSAGE='A separately provisioned community moderator is required.';END IF;
 SELECT coalesce(jsonb_agg(item ORDER BY created_at),'[]'::jsonb) INTO result FROM (SELECT rep.created_at,jsonb_build_object('id',rep.id,'roomId',rep.room_id,'noteId',rep.note_id,'reason',rep.reason,'note',rep.note,'createdAt',rep.created_at,'snapshot',CASE WHEN r.status<>'withdrawn' THEN r.snapshot ELSE NULL END,'reportedBody',CASE WHEN n.removed_at IS NULL THEN n.body ELSE NULL END,'roomStatus',r.status) item FROM public.learning_community_reports rep JOIN public.learning_community_rooms r ON r.id=rep.room_id LEFT JOIN public.learning_community_notes n ON n.id=rep.note_id WHERE rep.status='pending' ORDER BY rep.created_at LIMIT 50) queue;
 RETURN result;
END $$;

CREATE FUNCTION public.community_retention() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE count_reports integer;count_rooms integer;
BEGIN
 DELETE FROM public.learning_community_reports WHERE status='resolved' AND resolved_at<now()-interval '30 days';GET DIAGNOSTICS count_reports=ROW_COUNT;
 DELETE FROM public.learning_community_rooms r WHERE status='withdrawn' AND created_at<now()-interval '30 days' AND NOT EXISTS(SELECT 1 FROM public.learning_community_reports WHERE room_id=r.id);GET DIAGNOSTICS count_rooms=ROW_COUNT;
 RETURN jsonb_build_object('reportsRemoved',count_reports,'withdrawnRoomsRemoved',count_rooms);
END $$;

REVOKE ALL ON FUNCTION public.community_available(),public.community_snapshot(uuid,uuid,bigint,jsonb,text),public.community_action(uuid,uuid,text,text,jsonb),public.community_view(uuid),public.community_queue(uuid),public.community_retention() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.community_available(),public.community_snapshot(uuid,uuid,bigint,jsonb,text),public.community_action(uuid,uuid,text,text,jsonb),public.community_view(uuid),public.community_queue(uuid),public.community_retention() TO service_role;
