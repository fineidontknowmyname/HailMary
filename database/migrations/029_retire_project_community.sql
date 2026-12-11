REVOKE ALL ON FUNCTION public.community_available(),
  public.community_snapshot(uuid,uuid,bigint,jsonb,text),
  public.community_action(uuid,uuid,text,text,jsonb),
  public.community_view(uuid),
  public.community_queue(uuid),
  public.community_retention()
FROM service_role;

REVOKE ALL ON public.learning_community_moderators,
  public.learning_community_rooms,
  public.learning_community_members,
  public.learning_community_notes,
  public.learning_community_reports,
  public.learning_community_receipts
FROM service_role;

