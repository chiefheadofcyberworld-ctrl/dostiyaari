-- Remove friend RPC (canonical friendship row)
create or replace function public.remove_friend(p_other_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_a uuid;
  v_b uuid;
begin
  if v_me is null then
    raise exception 'not authenticated';
  end if;
  if p_other_user is null or p_other_user = v_me then
    raise exception 'invalid participant';
  end if;

  v_a := least(v_me, p_other_user);
  v_b := greatest(v_me, p_other_user);

  delete from public.friendships
   where user_id = v_a and friend_id = v_b;

  if not found then
    raise exception 'friendship not found';
  end if;
end;
$$;

revoke execute on function public.remove_friend(uuid) from public;
grant execute on function public.remove_friend(uuid) to authenticated;
