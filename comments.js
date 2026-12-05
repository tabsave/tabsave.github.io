const config = window.TABSAVE_COMMENTS_CONFIG || {};
const statusNode = document.getElementById("comments-status");
const listNode = document.getElementById("comments-list");
const formNode = document.getElementById("comment-form");
const signInButtons = ["github-signin", "google-signin", "account-open"].map((id) => document.getElementById(id));
const signOutButton = document.getElementById("github-signout");
const commentCount = document.getElementById("comment-count");
const accountDialog = document.getElementById("account-dialog");
const accountForm = document.getElementById("account-form");
const accountStatus = document.getElementById("account-status");
const reportDialog = document.getElementById("report-dialog");
const reportStatus = document.getElementById("report-status");
let accountMode = "signup";
let activeReportId = null;

function setCommentStatus(message, isError = false) {
  statusNode.textContent = message;
  statusNode.classList.toggle("is-error", isError);
}
function setAccountStatus(message, isError = false) {
  accountStatus.textContent = message;
  accountStatus.classList.toggle("is-error", isError);
}
function showSignInButtons(visible) {
  for (const button of signInButtons) button.hidden = !visible;
}

if (!config.supabaseUrl || !config.supabaseAnonKey) {
  setCommentStatus("The comment service isn’t connected yet. The site owner needs to finish the setup.");
  showSignInButtons(false);
} else {
  startComments().catch(() => setCommentStatus("Couldn’t connect to comments. Please try again later.", true));
}

async function startComments() {
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  const supabase = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
  });

  async function updateAuthState(session) {
    const user = session?.user;
    showSignInButtons(!user);
    signOutButton.hidden = !user;
    formNode.hidden = !user;
    if (user) {
      const suggested = user.user_metadata?.display_name || user.user_metadata?.user_name || "";
      const nameField = document.getElementById("comment-display-name");
      if (suggested && !nameField.value) nameField.value = suggested.slice(0, 40);
      setCommentStatus("Signed in. Your screen name and comment are public.");
    } else setCommentStatus("Sign in with GitHub, Google, or a TabSave account to comment or vote.");
    await loadComments(user);
  }

  async function loadComments(user) {
    const { data, error } = await supabase.from("comments")
      .select("id,user_id,display_name,body,rating,created_at,helpful_votes(user_id)")
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    renderComments(data || [], user);
  }

  function renderComments(comments, user) {
    listNode.replaceChildren();
    commentCount.textContent = `${comments.length} ${comments.length === 1 ? "comment" : "comments"}`;
    if (!comments.length) {
      const empty = document.createElement("p");
      empty.className = "comments-empty";
      empty.textContent = "No comments yet. You can start the conversation.";
      listNode.append(empty);
      return;
    }

    for (const comment of comments) {
      const card = document.createElement("article");
      card.className = "comment-card";
      const head = document.createElement("div");
      head.className = "comment-head";
      const author = document.createElement("strong");
      author.textContent = comment.display_name;
      const date = document.createElement("time");
      date.dateTime = comment.created_at;
      date.textContent = new Date(comment.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
      head.append(author, date);
      if (comment.rating !== null) {
        const rating = document.createElement("span");
        rating.className = "comment-rating";
        rating.textContent = `★ ${comment.rating}/10`;
        head.append(rating);
      }
      const body = document.createElement("p");
      body.className = "comment-body";
      body.textContent = comment.body;
      card.append(head, body);

      if (comment.rating !== null) {
        const votes = comment.helpful_votes || [];
        const ownVote = Boolean(user && votes.some((vote) => vote.user_id === user.id));
        const voteRow = document.createElement("div");
        voteRow.className = "comment-votes";
        const voteButton = document.createElement("button");
        voteButton.type = "button";
        voteButton.className = `helpful-button${ownVote ? " voted" : ""}`;
        voteButton.textContent = `${ownVote ? "✓" : "♡"} Was this comment useful? · ${votes.length}`;
        voteButton.setAttribute("aria-pressed", String(ownVote));
        voteButton.addEventListener("click", async () => {
          if (!user) {
            setCommentStatus("Sign in to vote on rated comments.");
            return;
          }
          voteButton.disabled = true;
          const result = ownVote
            ? await supabase.from("helpful_votes").delete().eq("comment_id", comment.id).eq("user_id", user.id)
            : await supabase.from("helpful_votes").insert({ comment_id: comment.id, user_id: user.id });
          if (result.error) setCommentStatus("Couldn’t save your vote. Please try again.", true);
          await loadComments(user);
        });
        voteRow.append(voteButton);
        card.append(voteRow);
      }

      const reportRow = document.createElement("div");
      reportRow.className = "comment-report-row";
      const reportButton = document.createElement("button");
      reportButton.type = "button";
      reportButton.className = "report-button";
      reportButton.textContent = "Report";
      reportButton.addEventListener("click", () => {
        if (!user) {
          setCommentStatus("Sign in before reporting a comment.");
          return;
        }
        activeReportId = comment.id;
        document.getElementById("report-form").reset();
        reportStatus.textContent = "";
        reportDialog.showModal();
      });
      reportRow.append(reportButton);
      card.append(reportRow);
      listNode.append(card);
    }
  }

  async function signInWithProvider(provider, button) {
    button.disabled = true;
    setCommentStatus(`Opening ${provider === "github" ? "GitHub" : "Google"} sign-in…`);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.href.split("#")[0] }
    });
    if (error) setCommentStatus("Couldn’t start sign-in. Check the site setup and try again.", true);
    button.disabled = false;
  }
  document.getElementById("github-signin").addEventListener("click", (event) => signInWithProvider("github", event.currentTarget));
  document.getElementById("google-signin").addEventListener("click", (event) => signInWithProvider("google", event.currentTarget));
  document.getElementById("account-open").addEventListener("click", () => {
    setAccountMode("signup");
    setAccountStatus("");
    accountDialog.showModal();
  });
  document.getElementById("account-close").addEventListener("click", () => accountDialog.close());
  document.getElementById("account-mode-toggle").addEventListener("click", () => setAccountMode(accountMode === "signup" ? "signin" : "signup"));
  document.getElementById("github-signout").addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setCommentStatus("Couldn’t sign out. Please try again.", true);
    else document.getElementById("comment-display-name").value = "";
  });

  function setAccountMode(mode) {
    accountMode = mode;
    const signingUp = mode === "signup";
    const name = document.getElementById("account-name");
    name.hidden = !signingUp;
    name.required = signingUp;
    document.querySelector("label[for='account-name']").hidden = !signingUp;
    document.getElementById("account-password").autocomplete = signingUp ? "new-password" : "current-password";
    document.getElementById("account-dialog-title").textContent = signingUp ? "Create a TabSave account" : "Sign in to TabSave";
    document.getElementById("account-submit").textContent = signingUp ? "Create account" : "Sign in";
    document.getElementById("account-mode-toggle").textContent = signingUp ? "Already have an account? Sign in" : "Need an account? Sign up";
    setAccountStatus("");
  }

  accountForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.getElementById("account-email").value.trim();
    const password = document.getElementById("account-password").value;
    const displayName = document.getElementById("account-name").value.trim();
    const submit = document.getElementById("account-submit");
    submit.disabled = true;
    setAccountStatus(accountMode === "signup" ? "Creating your account…" : "Signing in…");
    const result = accountMode === "signup"
      ? await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName.slice(0, 40) } } })
      : await supabase.auth.signInWithPassword({ email, password });
    submit.disabled = false;
    if (result.error) {
      setAccountStatus(result.error.message, true);
      return;
    }
    if (accountMode === "signup" && !result.data.session) {
      setAccountStatus("Check your inbox for the confirmation link, then come back and sign in.");
      return;
    }
    if (result.data.session) accountDialog.close();
  });

  document.getElementById("report-close").addEventListener("click", () => reportDialog.close());
  document.getElementById("report-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;
    if (!user || !activeReportId) {
      reportStatus.textContent = "Sign in to send a report.";
      return;
    }
    const submit = event.currentTarget.querySelector("button[type=submit]");
    submit.disabled = true;
    const { error } = await supabase.from("comment_reports").insert({
      comment_id: activeReportId,
      reporter_id: user.id,
      reason: document.getElementById("report-reason").value,
      details: document.getElementById("report-details").value.trim().slice(0, 500) || null
    });
    submit.disabled = false;
    if (error) {
      reportStatus.textContent = error.code === "23505" ? "You’ve already reported this comment." : "Couldn’t send the report. Please try again.";
      return;
    }
    reportStatus.textContent = "Report sent privately to the site owner.";
    setTimeout(() => reportDialog.close(), 1000);
  });

  formNode.addEventListener("submit", async (event) => {
    event.preventDefault();
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;
    const displayName = document.getElementById("comment-display-name").value.trim().slice(0, 40);
    const body = document.getElementById("comment-body").value.trim().slice(0, 1000);
    const ratingValue = document.getElementById("comment-rating").value;
    if (!user || !displayName || !body) return;
    const submit = formNode.querySelector("button[type=submit]");
    submit.disabled = true;
    const { error } = await supabase.from("comments").insert({
      user_id: user.id, display_name: displayName, body,
      rating: ratingValue ? Number(ratingValue) : null
    });
    submit.disabled = false;
    if (error) {
      setCommentStatus(error.code === "P0001" ? "Please wait a little before posting another comment." : "Couldn’t post your comment. Please try again.", true);
      return;
    }
    document.getElementById("comment-body").value = "";
    document.getElementById("comment-rating").value = "";
    setCommentStatus("Your comment is posted and visible to everyone.");
    await loadComments(user);
  });

  const { data: sessionData, error } = await supabase.auth.getSession();
  if (error) throw error;
  await updateAuthState(sessionData.session);
  supabase.auth.onAuthStateChange((_event, session) => {
    updateAuthState(session).catch(() => setCommentStatus("Couldn’t load comments. Please try again.", true));
  });
}
