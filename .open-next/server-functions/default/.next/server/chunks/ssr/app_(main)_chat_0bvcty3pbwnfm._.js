module.exports=[80308,a=>{"use strict";let b=(0,a.i(11857).registerClientReference)(function(){throw Error("Attempted to call ConversationList() from the server but ConversationList is on the client. It's not possible to invoke a client function from the server, it can only be rendered as a Component or passed to props of a Client Component.")},"[project]/app/(main)/chat/components/ConversationList.tsx","ConversationList");a.s(["ConversationList",0,b])},90299,a=>{"use strict";var b=a.i(80308);a.n(b)},79825,a=>{"use strict";var b=a.i(7997),c=a.i(98310);a.i(70396);var d=a.i(73727),e=a.i(95936),f=a.i(90299),g=a.i(33117),h=a.i(92277);let i={name:"plus",size:24,node:[["path",{d:"M5 12h14",key:"1ays0h"}],["path",{d:"M12 5v14",key:"s699le"}]]};i.node;let j=(0,h.f)(i);async function k(a,b){let{data:c}=await a.from("conversations").select(`
      id,
      updated_at,
      conversation_members!inner (
        user_id,
        profiles!inner (
          id,
          username,
          full_name,
          avatar_url
        )
      ),
       messages (
         id,
         conversation_id,
         content,
         created_at,
         sender_id,
         edited_at,
         read_at
       )
    `).eq("conversation_members.user_id",b).order("updated_at",{ascending:!1});return c?c.map(a=>{let c=a.conversation_members.find(a=>a.user_id!==b),d=a.messages[0]||null,e=a.messages.filter(a=>a.sender_id!==b&&null===a.read_at).length;return{id:a.id,updated_at:a.updated_at,other_user:c?.profiles[0]||{id:"",username:"",full_name:"",avatar_url:null},last_message:d,unread_count:e}}):[]}async function l(){let a=await (0,c.f)(),{data:{user:h}}=await a.auth.getUser();h||(0,d.redirect)("/login");let i=await k(a,h.id);return(0,b.jsxs)("div",{className:"h-full flex flex-col bg-[#080d18]",children:[(0,b.jsxs)("header",{className:"flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-950/80 sticky top-0 z-10",children:[(0,b.jsx)("div",{className:"flex items-center gap-3",children:(0,b.jsx)("h1",{className:"text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent",children:"Messages"})}),(0,b.jsx)("div",{className:"flex items-center gap-2",children:(0,b.jsxs)(e.default,{href:"/discover",className:"flex items-center gap-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg transition-colors",children:[(0,b.jsx)(j,{size:16}),"New Chat"]})})]}),(0,b.jsx)("main",{className:"flex-1 overflow-hidden",children:(0,b.jsx)(f.ConversationList,{initialConversations:i,currentUserId:h.id})}),(0,b.jsx)("div",{className:"md:hidden p-4 border-t border-slate-800 bg-slate-950/50",children:(0,b.jsxs)(e.default,{href:"/discover",className:"flex items-center justify-center gap-2 w-full bg-blue-600 hover:bg-blue-500 text-white px-4 py-3 rounded-xl font-medium transition-colors",children:[(0,b.jsx)(g.f,{size:18}),"Discover People"]})})]})}a.s(["default",0,l],79825)},87427,function(a){a.n(a.i(79825))}];

//# sourceMappingURL=app_%28main%29_chat_0bvcty3pbwnfm._.js.map