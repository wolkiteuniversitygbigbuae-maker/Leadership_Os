/**
 * 03_Auth.gs — Server-Side Authentication (SHA-256 + Salt) & Role-Based Access Control (RBAC)
 * ሁሉም የፈቃድ ቁጥጥሮች በሰርቨር ላይ ይረጋገጣሉ፤ UI መደበቅ ብቻውን እንደ ጥበቃ አይቆጠርም።
 */

const Auth = {
  generateSalt_: function() {
    return Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  },

  hashPasscode_: function(passcode, salt) {
    const raw = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      String(salt) + ':' + String(passcode),
      Utilities.Charset.UTF_8
    );
    return raw.map(function(b) {
      const hex = (b < 0 ? b + 256 : b).toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    }).join('');
  },

  login: function(identifier, passcode) {
    const idNorm = normalizePhone_(identifier);
    const rawId = String(identifier || '').trim().toUpperCase();
    if (!rawId || !passcode) {
      throw new Error('እባክዎ ስልክ ቁጥር (ወይም መለያ ID) እና ሚስጥር ቁጥር ያስገቡ።');
    }

    const people = Db.getAll(APP_CONFIG.SHEETS.PEOPLE, true);
    const person = people.find(function(p) {
      const active = p.is_active === true || String(p.is_active).toUpperCase() === 'TRUE';
      if (!active) return false;
      return (idNorm && normalizePhone_(p.phone) === idNorm) ||
             String(p.person_id).trim().toUpperCase() === rawId;
    });

    if (!person || !person.auth_hash || !person.salt) {
      throw new Error('የተሳሳተ መለያ ወይም ሚስጥር ቁጥር።');
    }

    const candidate = this.hashPasscode_(passcode, person.salt);
    if (candidate !== String(person.auth_hash)) {
      Audit.log({ person_id: person.person_id, system_role: person.system_role }, 'LOGIN_FAILED', 'AUTH', person.person_id, 'የተሳሳተ ሚስጥር ቁጥር ሙከራ');
      throw new Error('የተሳሳተ መለያ ወይም ሚስጥር ቁጥር።');
    }

    const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    const sessionUser = {
      person_id: person.person_id,
      full_name: person.full_name,
      phone: person.phone,
      dept_id: person.dept_id,
      role_title: person.role_title,
      system_role: person.system_role,
      role_label_am: APP_CONFIG.ROLE_LABELS_AM[person.system_role] || person.system_role
    };

    const expAt = Date.now() + (7 * 24 * 60 * 60 * 1000); // 7 ቀን የሚቆይ ቋሚ ሴሽን (Deploy ቢደረግም አይጠፋም!)
    const sessPayload = JSON.stringify({ user: sessionUser, exp: expAt });
    try {
      CacheService.getScriptCache().put('LOS_SESS_' + token, sessPayload, APP_CONFIG.SESSION_TTL_SEC);
    } catch (e) {}
    try {
      const props = PropertiesService.getScriptProperties();
      props.setProperty('LOS_SESS_' + token, sessPayload);
      this._pruneOldSessions_(props);
    } catch (e) {}
    Audit.log(sessionUser, 'LOGIN_OK', 'AUTH', person.person_id, 'ወደ ሲስተሙ ገብተዋል');

    return { token: token, user: sessionUser };
  },

  _pruneOldSessions_: function(props) {
    try {
      const all = props.getProperties();
      const now = Date.now();
      const keys = Object.keys(all).filter(function(k) { return k.indexOf('LOS_SESS_') === 0; });
      if (keys.length < 30) return;
      keys.forEach(function(k) {
        try {
          const parsed = JSON.parse(all[k]);
          if (!parsed.exp || parsed.exp < now) props.deleteProperty(k);
        } catch (e) {
          props.deleteProperty(k);
        }
      });
    } catch (e) {}
  },

  logout: function(token) {
    if (token) {
      try { CacheService.getScriptCache().remove('LOS_SESS_' + token); } catch (e) {}
      try { PropertiesService.getScriptProperties().deleteProperty('LOS_SESS_' + token); } catch (e) {}
    }
    return { loggedOut: true };
  },

  requireSession: function(token) {
    if (!token) throw new Error('SESSION_EXPIRED');
    const key = 'LOS_SESS_' + token;
    const cache = CacheService.getScriptCache();
    let raw = cache.get(key);
    if (!raw) {
      raw = PropertiesService.getScriptProperties().getProperty(key);
      if (raw) {
        try { cache.put(key, raw, APP_CONFIG.SESSION_TTL_SEC); } catch (e) {}
      }
    }
    if (!raw) throw new Error('SESSION_EXPIRED');
    const parsed = JSON.parse(raw);
    // Support both legacy plain sessionUser and new {user, exp}
    if (parsed && parsed.user) {
      if (parsed.exp && parsed.exp < Date.now()) {
        this.logout(token);
        throw new Error('SESSION_EXPIRED');
      }
      return parsed.user;
    }
    return parsed;
  },

  requireRole: function(token, allowedRoles) {
    const user = this.requireSession(token);
    if (allowedRoles.indexOf(user.system_role) === -1) {
      throw new Error('ይህን ተግባር ለማከናወን ፈቃድ የለዎትም።');
    }
    return user;
  },

  isMainExec: function(user) {
    return APP_CONFIG.MAIN_EXEC_ROLES.indexOf(user.system_role) !== -1;
  },

  canAccessDept: function(user, deptId) {
    if (this.isMainExec(user)) return true;
    return String(user.dept_id) === String(deptId);
  },

  sanitizePerson: function(p) {
    return {
      person_id: p.person_id,
      full_name: p.full_name,
      phone: p.phone,
      dept_id: p.dept_id,
      role_title: p.role_title,
      system_role: p.system_role,
      role_label_am: APP_CONFIG.ROLE_LABELS_AM[p.system_role] || p.system_role,
      last_contact_at: p.last_contact_at || '',
      next_followup_at: p.next_followup_at || '',
      is_active: p.is_active === true || String(p.is_active).toUpperCase() === 'TRUE'
    };
  },

  changeOwnPasscode: function(token, oldPasscode, newPasscode) {
    const user = this.requireSession(token);
    if (!newPasscode || String(newPasscode).trim().length < 6) {
      throw new Error('አዲሱ ሚስጥር ቁጥር ቢያንስ 6 ቁምፊ መሆን አለበት።');
    }
    const people = Db.getAll(APP_CONFIG.SHEETS.PEOPLE, true);
    const me = people.find(function(p) { return p.person_id === user.person_id; });
    if (!me) throw new Error('ተጠቃሚው አልተገኘም።');
    if (this.hashPasscode_(oldPasscode, me.salt) !== String(me.auth_hash)) {
      throw new Error('የድሮው ሚስጥር ቁጥር አልተዛመደም።');
    }
    const salt = this.generateSalt_();
    const hash = this.hashPasscode_(newPasscode, salt);
    Db.updateById(APP_CONFIG.SHEETS.PEOPLE, 'person_id', user.person_id, { auth_hash: hash, salt: salt });
    Audit.log(user, 'PASSCODE_CHANGED', 'PEOPLE', user.person_id, 'ሚስጥር ቁጥር ቀይረዋል');
    return { updated: true };
  }
};

const Audit = {
  log: function(user, action, entity, entityId, summary) {
    try {
      Db.append(APP_CONFIG.SHEETS.AUDIT_LOG, {
        audit_id: Db.nextId('AUD', APP_CONFIG.SHEETS.AUDIT_LOG, 'audit_id', 5),
        timestamp: nowIso_(),
        actor_id: user ? user.person_id : 'SYSTEM',
        actor_role: user ? user.system_role : 'SYSTEM',
        action: action,
        entity: entity,
        entity_id: entityId || '',
        summary: summary || ''
      });
    } catch (e) {}
  }
};
