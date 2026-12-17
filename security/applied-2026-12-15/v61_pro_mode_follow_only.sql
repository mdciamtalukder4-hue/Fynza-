-- v61 (2026-12-17): accounts in Professional mode can only be followed - nobody can send them a friend request.
CREATE OR REPLACE FUNCTION public.check_friend_request()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pref text;
begin
  if TG_OP = 'INSERT' and new.status = 'pending'
     and exists (select 1 from public.profiles p where p.id = new.addressee_id and p.professional_mode) then
    raise exception 'This is a Professional account. You can follow it, but you cannot send a friend request.';
  end if;
  select who_can_request into pref from public.user_settings where user_id = new.addressee_id;
  if coalesce(pref,'everyone') = 'friends_of_friends' then
    if not exists (
      select 1 from public.friendships a join public.friendships b
        on case when a.requester_id = new.requester_id then a.addressee_id else a.requester_id end
         = case when b.requester_id = new.addressee_id then b.addressee_id else b.requester_id end
      where a.status = 'accepted' and b.status = 'accepted'
        and new.requester_id in (a.requester_id, a.addressee_id)
        and new.addressee_id in (b.requester_id, b.addressee_id)
    ) then
      raise exception 'This person only accepts friend requests from friends of their friends.';
    end if;
  end if;
  return new;
end $function$;
