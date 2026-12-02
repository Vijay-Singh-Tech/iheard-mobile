import { withSupabase } from 'npm:@supabase/server@1';

import { handleCompanionChat } from './logic.ts';

export default {
  fetch: withSupabase({ auth: 'user' }, (request, context) =>
    handleCompanionChat(request, context.userClaims?.id, Deno.env.get('OPENAI_API_KEY'))),
};
