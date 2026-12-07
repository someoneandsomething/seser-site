(function () {
  'use strict';
  var MIN = 12, MAX = 72;
  var cfg = window.SESER_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var sections = ['checking', 'form-box', 'done', 'expired'];

  function show(id) {
    sections.forEach(function (s) { $(s).hidden = s !== id; });
  }

  var params = new URLSearchParams(window.location.search);
  var tokenHash = params.get('token_hash');
  var type = params.get('type');

  // Take the token out of the address bar as soon as it has been read
  try { history.replaceState(null, '', window.location.pathname); } catch (e) { /* ignore */ }

  if (!cfg.url || !cfg.key || cfg.url.indexOf('PASTE_') === 0 || cfg.key.indexOf('PASTE_') === 0 ||
      !window.supabase || !window.supabase.createClient ||
      !tokenHash || type !== 'recovery' || tokenHash.length > 200) {
    show('expired');
    return;
  }

  var client = window.supabase.createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'implicit' }
  });

  var verified = false;
  show('form-box');

  $('form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var msg = $('msg');
    var go = $('go');
    var a = $('pw1').value;
    var b = $('pw2').value;
    msg.textContent = '';
    if (a.length < MIN || a.length > MAX) {
      msg.textContent = 'The password must be ' + MIN + ' to ' + MAX + ' characters.';
      return;
    }
    if (a !== b) {
      msg.textContent = 'The two passwords do not match.';
      return;
    }
    go.disabled = true;

    function save() {
      return client.auth.updateUser({ password: a }).then(function (res) {
        if (res.error) {
          var code = res.error.code || '';
          msg.textContent =
            code === 'weak_password' ? 'Please choose a stronger password.' :
            code === 'same_password' ? 'Choose a password different from the old one.' :
            'Something went wrong. Please request a new link in the app.';
          go.disabled = false;
          return null;
        }
        $('pw1').value = '';
        $('pw2').value = '';
        return client.auth.signOut({ scope: 'local' }).catch(function () {}).then(function () { show('done'); });
      });
    }

    // The one-time link is only used up now, when the person presses the button
    var step = verified
      ? save()
      : client.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' }).then(function (v) {
          if (v.error) {
            show('expired');
            return null;
          }
          verified = true;
          return save();
        });
    step.catch(function () {
      msg.textContent = 'Something went wrong. Please try again.';
      go.disabled = false;
    });
  });
})();