window.__ModuleLoader__.load({
  id: '@local/dsh-global-instructions',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const id = 'local-global-instructions'
    const dictionaries = {
      zh: {
        title: '全局规则',
        scope: '所有工作区', count: '当前 {count} 个', exists: '已有文件', configured: '已设置', unset: '未设置',
        updated: '上次修改于 {time}', view: '查看', edit: '编辑', resume: '继续编辑', collapse: '收起',
        viewing: '已保存的规则', editing: '编辑全局规则', noRules: '还没有保存的规则，点击「编辑」开始编写。',
        draft: '有未保存的草稿，刷新页面会丢失。', previewHint: '这里仅显示已保存的内容。',
        statusRetry: '刷新状态',
        legacy: '当前服务暂不支持状态查询，仍可查看和编辑。',
        plain: '为保留完整内容，以下按原文显示。', shortcut: 'Ctrl / ⌘ + S 保存',
        rules: '规则内容（Markdown）',
        example: '例如\n\n- 默认用简体中文回复，先说结论。\n- 修改代码后，运行相关测试并说明结果。',
        save: '保存', saving: '正在保存…', loading: '正在读取…', reload: '重新加载', retry: '重试',
        saved: '已保存', clean: '已读取', newFile: '首次保存时创建文件', dirty: '尚未保存，刷新页面会丢失草稿',
        unknown: '无法确认文件状态', conflict: '文件有新版本',
        parkedConflict: '文件已在别处修改，草稿尚未保存。请点「继续编辑」核对最新内容。',
        replace: '用草稿覆盖…', confirmReplace: '用上方的草稿覆盖最新文件？未合并的修改将丢失。', overwrite: '确认覆盖',
        discard: '放弃修改', cancel: '取消', confirmDiscard: '放弃草稿并重新读取文件？',
        confirmClear: '保存后将清空并移除这份全局规则文件，所有工作区都会受到影响。', clear: '确认清空',
        warning: '全局规则接近或超过 64 KiB，部分内容可能无法加载。',
        changed: '文件已在别处修改。请对照下方的最新内容，在上方手动合并需要保留的规则。',
        disk: '文件最新内容', empty: '文件内容为空', missing: '文件已被移除',
        useDisk: '改用文件内容',
        permission: '没有读写规则文件的权限，请检查文件和目录权限。',
        special: '规则路径指向链接或特殊文件。请先在主机上检查该路径。',
        encoding: '请使用不含空字符的 UTF-8 文本。', large: '文件超过编辑器的 1 MiB 上限，请缩短内容。',
        space: '存储空间不足，请释放空间后重试。', storage: '无法访问规则文件，请检查主机上的文件后重试。',
        network: '暂时无法连接 DSH，请检查连接后重试。', invalid: '请求失败，请刷新 DSH 后重试。',
        access: '当前连接无权访问全局规则。请使用已登录的 DSH 所有者账户。',
        check: '文件在读取时发生变化，请重新加载。',
      },
      en: {
        title: 'Global rules',
        scope: 'All workspaces', count: '{count} currently', exists: 'File present', configured: 'Configured', unset: 'Not set',
        updated: 'Last modified {time}', view: 'View', edit: 'Edit', resume: 'Resume draft', collapse: 'Close',
        viewing: 'Saved rules', editing: 'Edit global rules', noRules: 'No rules saved yet. Choose Edit to get started.',
        draft: 'You have an unsaved draft. Refreshing the page will discard it.', previewHint: 'Only saved content is shown here.',
        statusRetry: 'Refresh status',
        legacy: 'File status is unavailable on this host version. You can still view and edit your rules.',
        plain: 'Showing the original text to preserve all content.', shortcut: 'Ctrl / ⌘ + S to save',
        rules: 'Rules (Markdown)', example: 'For example\n\n- Start with the conclusion.\n- After changing code, run the relevant tests and report the results.',
        save: 'Save', saving: 'Saving…', loading: 'Loading…', reload: 'Reload', retry: 'Retry',
        saved: 'Saved', clean: 'Loaded', newFile: 'Created on first save', dirty: 'Unsaved changes will be lost on refresh',
        unknown: 'File status unknown', conflict: 'File changed',
        parkedConflict: 'The file changed and the draft was not saved. Choose Resume draft to compare the latest version.',
        replace: 'Replace with draft…', confirmReplace: 'Replace the latest file with your draft? Any unmerged changes will be lost.', overwrite: 'Confirm replacement',
        discard: 'Discard changes', cancel: 'Cancel', confirmDiscard: 'Discard your draft and reload the file?',
        confirmClear: 'Saving will clear and remove this global rules file for all workspaces.', clear: 'Clear rules',
        warning: 'Global rules near or over 64 KiB may not load in full.',
        changed: 'The file changed elsewhere. Compare the latest text below with your draft above and merge any changes you want to keep.',
        disk: 'Latest file contents', empty: 'The file is empty', missing: 'The file was removed',
        useDisk: 'Use file contents',
        permission: 'Check the file and directory permissions and try again.',
        special: 'This path points to a link or special file. Check the path on the host.',
        encoding: 'Use UTF-8 text without null characters.', large: 'Shorten the file to fit the 1 MiB editor limit.',
        space: 'Free some disk space and try again.', storage: 'Could not access the rules file. Check the file on the host and retry.',
        network: 'Cannot reach DSH. Check your connection and retry.', invalid: 'Request failed. Refresh DSH and retry.',
        access: 'Access denied. Sign in as the DSH owner to edit global rules.',
        check: 'The file changed while it was being read. Reload and try again.',
      },
    }

    Object.assign(dictionaries.zh, {
      native: '原生全局规则', nativeScope: '修改会影响所有使用原生规则的工作区。', nativeEditing: '编辑原生全局规则',
      add: '添加规则', blankDoc: '新建规则', importFile: '导入文件', importWorkspace: '从工作区导入',
      noDocuments: '还没有规则', name: '规则名称', copy: '复制', remove: '删除', more: '更多操作',
      assign: '适用工作区', selectAll: '全选', deselectAll: '取消全选',
      unassigned: '未分配工作区（AI 暂不读取）', assignedTo: '正在使用「{name}」', outOfDate: '待同步', checkLink: '待核对', unregistered: '已失联',
      linkChanged: '外部已修改', linkUnavailable: '目录不可用', linkUnreadable: '文件无法读取', switched: '已切换规则',
      linkLarge: '文件超限', largeKeep: '文件超过 1 MiB，保留关联，本次不同步', largeForget: '文件超过 1 MiB，仅解除关联，不恢复或移除文件',
      largeSkip: '文件超过 1 MiB，跳过此工作区，保留当前状态',
      reconnect: '重新关联此目录，保留首次关联前的备份', reconnectSwitch: '从「{name}」重新关联到当前规则，保留首次关联前的备份',
      back: '返回', backList: '返回规则列表', hide: '收起对比', reviewChanges: '确认变更',
      applySave: '确认保存', applySync: '确认同步', applyDelete: '确认删除',
      onlyLibrary: '只保存到规则库，不修改工作区。', projectWarning: '工作区的 AGENTS.md 变更可能出现在 Git 中。',
      deleteWarning: '删除「{name}」并解除以下关联？', deleteNone: '从规则库删除「{name}」？',
      createFile: '新建文件', replaceFile: '备份并替换原文件', adopt: '内容相同，仅建立关联', switchRule: '从「{name}」切换', orphanKeep: '工作区已不在当前列表，保留关联记录，不访问目录', orphanForget: '仅移除这条失联关联记录，不访问或改动目录文件',
      updateFile: '更新文件', unchanged: '内容未变', restore: '恢复首次关联前的文件', archive: '移入备份，移除工作区文件',
      compare: '对比内容', before: '工作区当前内容', after: '确认后内容', absent: '无文件', allow: '已核对，同意本项变更', formatOnly: '正文相同，差异在 BOM、换行或文件权限等格式属性。',
      external: '工作区文件已被修改，尚未覆盖。', backup: '备份位置', done: '已保存', removed: '已删除',
      incomplete: '部分操作未完成，请核对下列工作区。', skipped: '未执行',
      savedDraft: '有一份未保存的草稿，刷新页面会丢失。', discardDoc: '确定放弃这份未保存的草稿？',
      draftBusy: '请先处理已有草稿。', stale: '记录已变化，请重新核对。', expired: '确认已过期，请返回后重新检查。',
      blank: '规则正文不能为空。', duplicate: '已有同名规则，请换个名称。', unavailable: '工作区不可用或未登记。',
      privateDir: '文档目录不安全，请检查目录位置及权限。', moved: '工作区已变更，未写入。',
      noFile: '该工作区没有 AGENTS.md。', damaged: '文档或备份缺失、损坏，已停止操作。',
      busy: '文档目录被锁定，请确认其他保存已结束。', interrupted: '上次写入中断，请重新对比并确认。',
      unconfirmed: '请逐项对比并确认。',
      newCopy: '存为新规则', lost: '连接中断，无法确认保存结果，请刷新规则列表核对。',
    })
    Object.assign(dictionaries.en, {
      native: 'Native global rules', nativeScope: 'Changes affect every workspace that loads native rules.', nativeEditing: 'Edit native global rules',
      add: 'Add rules', blankDoc: 'New document', importFile: 'Import file', importWorkspace: 'Import from workspace',
      noDocuments: 'No rules yet', name: 'Document name', copy: 'Copy', remove: 'Delete', more: 'More actions',
      assign: 'Workspaces', selectAll: 'Select all', deselectAll: 'Clear selection',
      unassigned: 'Not assigned (not read by AI)', assignedTo: 'Using “{name}”', outOfDate: 'Sync needed', checkLink: 'Review needed', unregistered: 'Unregistered',
      linkChanged: 'Changed externally', linkUnavailable: 'Folder unavailable', linkUnreadable: 'Cannot read file', switched: 'Rule switched',
      linkLarge: 'File too large', largeKeep: 'File exceeds 1 MiB. Keep the link and skip this sync.', largeForget: 'File exceeds 1 MiB. Unlink only, without restoring or removing the file.',
      largeSkip: 'File exceeds 1 MiB. Skip this workspace without changing its association.',
      reconnect: 'Relink this directory and retain the original backup', reconnectSwitch: 'Relink from “{name}” and retain the original backup',
      back: 'Back', backList: 'Back to rules', hide: 'Hide comparison', reviewChanges: 'Review changes',
      applySave: 'Confirm save', applySync: 'Confirm sync', applyDelete: 'Confirm deletion',
      onlyLibrary: 'Save to the library only. No workspace files will change.', projectWarning: 'Changes to workspace AGENTS.md files may appear in Git.',
      deleteWarning: 'Delete “{name}” and unlink these workspaces?', deleteNone: 'Delete “{name}” from the library?',
      createFile: 'Create file', replaceFile: 'Back up and replace original', adopt: 'Same content, link only', switchRule: 'Switch from “{name}”', orphanKeep: 'Workspace is not listed. Keep its link without accessing the directory.', orphanForget: 'Forget this orphaned link only. The directory and file are not accessed or changed.',
      updateFile: 'Update file', unchanged: 'No changes', restore: 'Restore original file', archive: 'Back up and remove workspace file',
      compare: 'Compare', before: 'Current workspace file', after: 'After confirmation', absent: 'No file', allow: 'I reviewed and approve this change', formatOnly: 'The text is identical; only the BOM, line endings, permissions or other file metadata differ.',
      external: 'The workspace file changed outside the plugin. It has not been overwritten.', backup: 'Backup location', done: 'Saved', removed: 'Deleted',
      incomplete: 'Some operations did not complete. Check the workspaces below.', skipped: 'Not attempted',
      savedDraft: 'You have a draft. A page refresh will discard it.', discardDoc: 'Discard this unsaved draft?',
      draftBusy: 'Resolve your unsaved draft first.', stale: 'The record changed. Review the latest version.', expired: 'Confirmation expired. Go back and review again.',
      blank: 'Enter some rules first.', duplicate: 'This document name is already in use.', unavailable: 'Workspace is unavailable or unregistered.',
      privateDir: 'Check the document directory and its permissions.', moved: 'The workspace changed. No file was written.',
      noFile: 'No AGENTS.md in this workspace.', damaged: 'A document or backup is missing or damaged. Operation stopped.',
      busy: 'The library is locked. Check for another save in progress.', interrupted: 'The last write was interrupted. Compare and confirm again.',
      unconfirmed: 'Compare and approve each replacement.',
      newCopy: 'Save as new', lost: 'The save result is unknown. Refresh the list and check before retrying.',
    })

    Object.assign(dictionaries.zh, {
      editDoc: '编辑规则', sharedHint: '将同步到 {count} 个工作区', nameRequired: '请填写规则名称。', nameInvalid: '请输入 1 至 80 个字符的名称，不含控制字符。', fileRead: '无法读取所选本地文件，请重新选择后再试。',
      bytesHint: '规则接近或超过 64 KiB，部分内容可能无法加载。', noWorkspaces: '暂无可选工作区',
      previousMissing: '已失联，取消勾选只会解除关联', reviewBlocked: '请返回处理异常的工作区。',
      pendingApprovals: '还有 {count} 项待确认', compareFirst: '请先对比内容', resultDetail: '查看变更和备份',
      importOriginal: '导入副本', ruleActions: '「{name}」的更多操作', chooseFor: '为「{name}」选择工作区',
      allCurrent: '工作区内容已是最新', unlink: '将解除关联',
      olderHost: '当前 DSH 服务尚未加载规则库。请在方便时重启 DSH 服务，刷新页面后重试。',
      recheck: '刷新规则列表', staleDraft: '规则库已更新，草稿已保留。可另存为新规则，或返回列表放弃草稿后重新读取。',
      confirmDraft: '确认放弃', next: '查看变更',
      applied: '同步完成', waiting: '正在核对…',
      orphanAllow: '同意仅解除关联记录，工作区文件保持不变', unavailableKeep: '工作区目录缺失或身份已改变：保留关联，暂不同步', unavailableForget: '仅解除不可用工作区的关联，不读取、恢复或移除目录文件',
      loadLoaded: '已读取', loadNotLoaded: '最近会话未加载', loadStale: '待新消息读取', loadOverBudget: '超 64 KiB', loadNoGit: '无 .git',
      loadNotLoadedTip: '该工作区最近的会话未加载原生规则，可能是使用了 chat/minimal 等未启用规则加载器的预设，或在无 .git 目录的子目录中开启了会话。',
      loadStaleTip: '规则文件在最近一次会话加载后有更新，下一条消息或新开会话时会读取最新版本。',
      loadNoSessionTip: '该工作区尚无已发送消息的会话，新开会话即可读取。',
      loadOverBudgetTip: '文件超过 DSH 默认 64 KiB 原生加载预算，末尾部分可能被截断。',
      loadNoGitTip: '目录中没有 .git 标记：在根目录开启会话可读到规则，但在子目录开启会话时 DSH 不会向上读取根目录 AGENTS.md。',
    })
    Object.assign(dictionaries.en, {
      editDoc: 'Edit document', sharedHint: 'Syncs to {count} workspaces', nameRequired: 'Enter a name for this rule.', nameInvalid: 'Use 1 to 80 characters without control characters.', fileRead: 'Could not read the selected file. Choose the file again and retry.',
      bytesHint: 'Rules near or over 64 KiB may not load in full.', noWorkspaces: 'No workspaces available',
      previousMissing: 'Unregistered. Clearing only forgets this link.', reviewBlocked: 'Go back and resolve the workspace errors.',
      pendingApprovals: 'Awaiting confirmation: {count}', compareFirst: 'Compare first', resultDetail: 'Changes and backups',
      importOriginal: 'Import copy', ruleActions: 'More actions for “{name}”', chooseFor: 'Select workspaces for “{name}”',
      allCurrent: 'Workspace files are up to date', unlink: 'Will unlink',
      olderHost: 'This DSH host has not loaded the library yet. Restart DSH when convenient, then refresh the page.',
      recheck: 'Refresh the list', staleDraft: 'The library changed. Your draft is preserved. Save an independent copy, or return to the list and discard the draft before reloading.',
      confirmDraft: 'Confirm discard', next: 'Review changes',
      applied: 'Sync complete', waiting: 'Checking…',
      orphanAllow: 'Forget the association only; leave workspace files unchanged', unavailableKeep: 'Directory missing or replaced: retain the link without syncing', unavailableForget: 'Forget this unavailable association only, without reading, restoring or removing workspace files',
      loadLoaded: 'Loaded', loadNotLoaded: 'Not loaded', loadStale: 'Pending next message', loadOverBudget: 'Over 64 KiB', loadNoGit: 'No .git',
      loadNotLoadedTip: 'Recent session in this workspace did not load native rules. Check if a preset without instruction loading (such as chat or minimal) was used, or if a session started in a subdirectory without .git.',
      loadStaleTip: 'The rule file changed after the last session load. The updated rules will be read on the next message or in a new session.',
      loadNoSessionTip: 'No active session with messages yet. Start a new session to load these rules.',
      loadOverBudgetTip: 'File exceeds DSH’s default 64 KiB native loading budget; trailing content may be truncated.',
      loadNoGitTip: 'No .git marker in this directory: sessions at the root read AGENTS.md, but sessions started in subdirectories will not walk up to it.',
    })

    async function post(payload, signal) {
      const response = await fetch('api/local-global-instructions', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), signal,
      })
      const data = await response.json().catch(() => null)
      if (!response.ok) {
        // A linked client can be newer than the running Host until its next start.
        // Never fall back to fetching the document to fill a collapsed card.
        if ((payload.action === 'status' || payload.action === 'catalog') && response.status === 400 && data?.error === 'invalid') {
          throw new Error(payload.action === 'status' ? 'legacy' : 'olderHost')
        }
        const fallback = [401, 403].includes(response.status) ? 'access' : 'network'
        throw new Error(data?.error && Object.hasOwn(dictionaries.en, data.error) ? data.error : fallback)
      }
      if (!data || typeof data !== 'object') throw new Error('invalid')
      return data
    }

    async function request(payload, signal) {
      const data = await post(payload, signal)
      if (typeof data?.path !== 'string' || !Number.isSafeInteger(data.maxBytes) || data.maxBytes < 1) throw new Error('invalid')
      if (payload.action === 'status') {
        if (!Number.isSafeInteger(data.size) || data.size < 0 || !(data.modifiedAt === null || Number.isFinite(data.modifiedAt))
          || 'content' in data || 'revision' in data) throw new Error('invalid')
      } else if (typeof data.content !== 'string' || !(data.revision === null || /^[a-f0-9]{64}$/.test(data.revision))) {
        throw new Error('invalid')
      }
      return data
    }

    function fileBytes(text, file) {
      const source = file?.crlf ? text.replaceAll('\n', '\r\n') : text
      return new TextEncoder().encode(source).length + (file?.bom ? 3 : 0)
    }

    function workspaceCount(snapshot) {
      return snapshot?.phase === 'ready' && snapshot.state === 'idle' ? snapshot.items.length : null
    }

    // Keep only metadata in the collapsed view. A parked draft is private to
    // this activation and can only be revealed by explicitly resuming editing.
    function summaryOf(file) {
      const { path, modifiedAt, maxBytes } = file
      const size = file.size ?? fileBytes(file.content, file)
      const status = typeof file.content === 'string' ? (file.content.trim() ? 'configured' : 'unset')
        : size ? 'exists' : 'unset'
      return { path, modifiedAt, maxBytes, size, status }
    }
    function createEditor() {
      const listeners = new Set()
      let draft = null
      let active
      let closedDuringSave = false
      let unreadError = ''
      let state = {
        mode: 'card', summary: null, preview: null, editor: null, hasDraft: false,
        pending: '', error: '', confirm: '', saved: false,
      }
      const dirty = () => Boolean(draft && (draft.needsCheck || draft.latest || draft.text !== draft.file.content))
      const canClearExisting = (file, text) => Boolean(file?.revision && !text.trim())
      const matchesDraft = (file, text) => file.content === text && !canClearExisting(file, text)
      function requireCheck() {
        draft = { ...draft, latest: null, needsCheck: true }
      }
      function update(change) {
        state = { ...state, ...change, hasDraft: dirty() }
        state.editor = state.mode === 'edit' ? draft : null
        for (const notify of listeners) notify()
      }
      function collapse() {
        // An explicit save may finish after the settings section was closed.
        const saving = state.pending === 'save'
        if (saving) closedDuringSave = true
        if (!saving) {
          active?.abort()
          active = undefined
        }
        if (dirty()) requireCheck()
        else draft = null
        update({ mode: 'card', preview: null, confirm: '', error: '', pending: saving ? 'save' : '' })
      }
      function saved(file) {
        draft = null
        update({ mode: 'card', preview: null, summary: summaryOf(file), saved: true })
      }
      function reconcile(file) {
        if (matchesDraft(file, draft.text)) return { file, text: file.content, latest: null }
        const latest = file.revision === draft.file.revision ? null : file
        return { file: draft.file, text: draft.text, latest }
      }
      async function run(action, mode, { base, resume = false, keepError = '' } = {}) {
        if (state.pending) return
        const controller = new AbortController()
        active = controller
        const timer = setTimeout(() => controller.abort(), 20000)
        if (action === 'load' && mode === 'edit') {
          if (dirty()) requireCheck()
          else draft = null
        }
        update({ mode, pending: action, preview: null, confirm: '', error: keepError, saved: false,
          summary: action === 'status' ? null : state.summary })
        try {
          const payload = action === 'save' ? { action, revision: base.revision, content: draft.text } : { action }
          let result
          try {
            result = await request(payload, controller.signal)
          } catch (error) {
            if (error.message !== 'changed' || action !== 'save' || controller !== active) throw error
            requireCheck()
            if (state.mode !== 'edit') {
              if (closedDuringSave) unreadError = 'parkedConflict'
              return update({ summary: null, error: 'parkedConflict' })
            }
            // The write is complete. This follow-up read can now be cancelled.
            update({ pending: 'load', summary: null })
            const latest = await request({ action: 'load' }, controller.signal)
            if (controller !== active) return
            if (matchesDraft(latest, draft.text)) return saved(latest)
            draft = reconcile(latest)
            update({ summary: summaryOf(latest) })
            return
          }
          if (controller !== active) return
          if (action === 'save') return saved(result)
          if (action === 'status') return update({ summary: summaryOf(result) })
          if (mode === 'edit') draft = resume ? reconcile(result) : { file: result, text: result.content, latest: null }
          update({ summary: summaryOf(result), preview: mode === 'view' ? result.content : null })
        } catch (error) {
          if (controller !== active) return
          const code = error.message === 'changed' ? 'check' : error.message
          const shown = Object.hasOwn(dictionaries.en, code) ? code : 'network'
          if (action === 'save' && closedDuringSave) unreadError = shown
          update({ error: shown, summary: null })
        } finally {
          clearTimeout(timer)
          if (controller === active) {
            if (action === 'save') closedDuringSave = false
            active = undefined
            update({ pending: '' })
          }
        }
      }
      return {
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
        snapshot() { return state },
        open() {
          const keepError = unreadError
          unreadError = ''
          collapse()
          return run('status', 'card', { keepError })
        },
        collapse,
        view() {
          if (state.mode !== 'edit') return run('load', 'view')
        },
        beginEdit() {
          if (state.mode === 'edit' && draft && !draft.needsCheck) return
          return run('load', 'edit', { resume: dirty() })
        },
        edit(text) {
          if (state.mode !== 'edit' || !draft || state.pending) return
          draft = { ...draft, text }
          update({ confirm: '' })
        },
        reload() {
          if (state.pending) return
          if (state.mode === 'card') return run('status', 'card')
          if (state.mode === 'edit' && dirty() && state.confirm !== 'discard') return update({ confirm: 'discard' })
          return run('load', state.mode)
        },
        save() {
          if (state.mode !== 'edit' || state.pending || !draft || draft.latest || draft.needsCheck) return
          const { file, text } = draft
          const clearingExisting = canClearExisting(file, text)
          if ((text === file.content && !clearingExisting) || fileBytes(text, file) > file.maxBytes) return
          if (clearingExisting && state.confirm !== 'clear') return update({ confirm: 'clear' })
          return run('save', 'edit', { base: file })
        },
        replace() {
          if (state.mode !== 'edit' || state.pending || !draft?.latest || draft.needsCheck) return
          const { latest, text } = draft
          if (fileBytes(text, latest) > latest.maxBytes) return
          if (state.confirm !== 'replace') return update({ confirm: 'replace' })
          return run('save', 'edit', { base: latest })
        },
        cancel() { update({ confirm: '' }) },
        dispose() {
          listeners.clear()
          active?.abort()
          active = undefined
          draft = null
          closedDuringSave = false
          unreadError = ''
          update({ mode: 'card', preview: null, pending: '', confirm: '' })
        },
      }
    }

    // Parse a small, passive Markdown subset. Keep URLs and HTML as text.
    // The editor always uses the untouched source, never this projection.
    function previewBlocks(text) {
      if (text.length > 128 * 1024) return null
      const blocks = []
      const lists = []
      let fence, blanks = 0, count = 0
      for (const line of text.split('\n')) {
        if (fence) {
          const closing = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)
          if (closing && closing[1][0] === fence[0] && closing[1].length >= fence.length) fence = null
          else blocks.at(-1).lines.push(line)
          continue
        }
        if (!line.trim()) { blanks++; continue }
        if (++count > 1500 || blanks > 24) return null
        const gap = blanks
        blanks = 0
        const item = /^([ \t]*)([-+*]|\d{1,9}[.)])[ \t]+(.+)$/.exec(line)
        if (item) {
          const indent = item[1].replaceAll('\t', '    ').length
          const kind = item[2].length > 1 ? 'ol' : 'ul'
          while (lists.length && lists.at(-1).indent > indent) lists.pop()
          if (lists.at(-1)?.indent === indent && lists.at(-1).kind !== kind) lists.pop()
          if (lists.at(-1)?.indent !== indent) {
            if (lists.length >= 6 || (!lists.length && indent > 3)) return null
            const parent = lists.at(-1)?.items.at(-1)
            const list = { kind, indent, items: [] }
            if (parent) parent.children.push(list)
            else blocks.push(list)
            lists.push(list)
          }
          const number = kind === 'ol' ? parseInt(item[2], 10) : undefined
          lists.at(-1).items.push({ number, text: item[3], children: [], gap })
          continue
        }
        // Preserve ambiguous indented continuations as source instead of losing hierarchy.
        if (lists.length && /^[ \t]/.test(line)) return null
        lists.length = 0
        if (gap) blocks.push({ kind: 'gap', lines: gap })
        const code = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
        if (code) {
          // A same-line code span or unsupported info string must never vanish.
          if (!/^[\w.+#-]*$/.test(code[2].trim())) return null
          fence = code[1]
          blocks.push({ kind: 'pre', lines: [] })
          continue
        }
        const heading = /^ {0,3}(#{1,6})\s+(.+)$/.exec(line)
        if (heading) {
          blocks.push({ kind: 'h' + Math.min(6, heading[1].length + 2), text: heading[2] })
        } else if (/^>\s?/.test(line)) {
          blocks.push({ kind: 'blockquote', text: line.replace(/^>\s?/, '') })
        } else {
          blocks.push({ kind: 'p', text: line })
        }
      }
      return fence ? null : blocks
    }

    function workspaceItems(snapshot) {
      return workspaceCount(snapshot) === null ? null : snapshot.items
    }
    // Titles are for display only. Never address a workspace by its title or path.
    function workspaceChoices(catalog, doc) {
      const links = new Map()
      for (const rule of catalog.documents) {
        for (const link of rule.workspaces) links.set(link.workspaceId, rule)
      }
      const rows = [...catalog.workspaces]
      const registered = new Set(rows.map(w => w.workspaceId))
      for (const link of doc?.workspaces ?? []) {
        if (!registered.has(link.workspaceId)) rows.push({ ...link, missing: true })
      }
      const counts = new Map()
      for (const row of rows) counts.set(row.title, (counts.get(row.title) ?? 0) + 1)
      return rows.map(row => {
        const owner = links.get(row.workspaceId)
        return { ...row, showPath: counts.get(row.title) > 1, linked: Boolean(doc && owner?.id === doc.id),
          otherRule: doc && owner && owner.id !== doc.id ? owner.name : null }
      })
    }
    function formInfo(form, catalog) {
      const size = fileBytes(form.content)
      const name = form.name.trim()
      const invalidChars = /[\x00-\x1f\x7f]/.test(form.name)
      const validName = Boolean(name && name.length <= 80 && !invalidChars)
      const valid = Boolean(validName && form.content.trim() && size <= 1024 * 1024)
      const stale = Boolean(form.id && form.revision !== catalog?.revision)
      const count = catalog?.documents.find(doc => doc.id === form.id)?.workspaces.length ?? 0
      const notice = size > 1024 * 1024 ? 'large'
        : (invalidChars || name.length > 80) ? 'nameInvalid'
        : !name && (form.name || form.content) ? 'nameRequired'
        : form.content && !form.content.trim() ? 'blank' : size >= 60 * 1024 ? 'bytesHint' : null
      return { valid, stale, count, notice }
    }
    function normalizeName(raw) {
      return String(raw ?? '').replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, 80).replace(/[\uD800-\uDBFF]$/, '').trim()
    }
    function linkStatus(link) {
      if (link.missing) return 'unregistered'
      if (link.issue === 'moved' || link.issue === 'unavailable') return 'linkUnavailable'
      if (link.issue === 'large') return 'linkLarge'
      if (link.interrupted) return 'checkLink'
      if (link.issue) return link.issue === 'changed' ? 'linkChanged' : 'linkUnreadable'
      return link.outdated ? 'outOfDate' : null
    }
    function linkHealth(link) {
      if (linkStatus(link)) return { tags: [], warning: false, loaded: false, notes: [] }
      const tags = []
      const notes = []
      let warning = false
      let loaded = false
      if (link.loadState === 'loaded') { tags.push('loadLoaded'); loaded = true }
      else if (link.loadState === 'notLoaded') { tags.push('loadNotLoaded'); notes.push('loadNotLoadedTip'); warning = true }
      else if (link.loadState === 'stale') { tags.push('loadStale'); notes.push('loadStaleTip') }
      else if (link.loadState === 'noSession') { notes.push('loadNoSessionTip') }
      if (link.oversizedBudget) { tags.push('loadOverBudget'); notes.push('loadOverBudgetTip'); warning = true }
      if (link.noGit) {
        notes.push('loadNoGitTip')
        if (!loaded) tags.push('loadNoGit')
      }
      return { tags, warning, loaded: loaded && !warning, notes }
    }
    function reviewItems(items) {
      // A matching file can still be an external edit. Never hide an approval.
      return items.filter(item => item.kind !== 'unchanged' || item.error || item.needsApproval || item.compareRequired || item.changed)
    }
    function canCommit(s) {
      return Boolean(s.review && !s.pending && (!s.error || s.error === 'busy') && s.review.items.every(item =>
        !item.error && (!item.needsApproval || s.approvals.includes(item.id))
          && (!(item.compareRequired ?? (s.review.op === 'delete' || item.needsApproval)) || s.compared.includes(item.id))))
    }
    async function importText(file) {
      if (file.size > 1024 * 1024) throw new Error('large')
      let buffer
      try { buffer = await file.arrayBuffer() } catch { throw new Error('fileRead') }
      let content
      try { content = new TextDecoder('utf-8', { fatal: true }).decode(buffer) } catch { throw new Error('encoding') }
      if (content.includes('\0')) throw new Error('encoding')
      return content.replace(/\r\n?/g, '\n')
    }
    function createManager() {
      const listeners = new Set()
      const reset = { page: 'list', form: null, selected: [], doc: null, preview: null, review: null,
        approvals: [], compared: [], comparison: null, error: '', discard: false }
      let state = { ...reset, catalog: null, result: null, pending: '', hasDraft: false }
      let active, parked
      let closedDuringCommit = false
      let unreadResult = null
      let unreadError = ''
      function update(patch) {
        state = { ...state, ...patch, hasDraft: Boolean(parked) }
        for (const notify of listeners) notify()
      }
      function stop() {
        active?.abort()
        active = undefined
      }
      function close() {
        if (state.pending === 'commit') {
          closedDuringCommit = true
          return
        }
        stop()
        if (state.form?.dirty) parked = state.form
        update({ ...reset, pending: '' })
      }
      async function run(action, work, finish, { keepResult = null, keepError = '' } = {}) {
        if (state.pending) return
        const controller = new AbortController()
        active = controller
        const timer = setTimeout(() => controller.abort(), action === 'commit' ? 120000 : 30000)
        update({ pending: action, error: keepError, result: keepResult })
        try {
          const value = await work(controller.signal)
          if (active === controller) finish(value)
          return value
        } catch (error) {
          if (active !== controller) return
          const code = Object.hasOwn(dictionaries.en, error.message) ? error.message : 'network'
          const shown = action === 'commit' && code === 'network' ? 'lost' : code
          if (action === 'commit' && closedDuringCommit) unreadError = shown
          update({ error: shown })
        } finally {
          clearTimeout(timer)
          if (active === controller) {
            if (action === 'commit') closedDuringCommit = false
            active = undefined
            update({ pending: '' })
          }
        }
      }
      function send(input, finish, options) {
        return run(input.action, signal => post(input, signal), finish, options)
      }
      function editForm(name, content, id = null, revision = state.catalog?.revision ?? null) {
        update({ ...reset, page: 'edit', form: { id, name, content, originalName: name, originalContent: content,
          revision, dirty: id ? false : Boolean(name || content) }, result: null })
      }
      function uniqueName(base) {
        const used = new Set(state.catalog?.documents.map(doc => doc.name) ?? [])
        if (!used.has(base)) return base
        let suffix = 2
        let name
        do {
          const tag = ` (${suffix++})`
          name = base.slice(0, 80 - tag.length).replace(/[\uD800-\uDBFF]$/, '') + tag
        } while (used.has(name))
        return name
      }
      function check(change) {
        return send({ action: 'review', change }, review => {
          if (!Array.isArray(review.items) || !review.token) throw new Error('invalid')
          update({ review: { ...review, op: change.op, name: change.name, newDocument: change.op === 'save' && change.id === null }, approvals: [], compared: [], comparison: null, preview: null })
        })
      }
      function refresh(options) {
        return send({ action: 'catalog' }, catalog => {
          if (!Array.isArray(catalog.documents)) throw new Error('invalid')
          if (!Array.isArray(catalog.workspaces)) throw new Error('olderHost')
          const doc = state.doc && catalog.documents.find(doc => doc.id === state.doc.id)
          if (state.page === 'delete' || state.page === 'assign' && !doc) {
            update({ ...reset, catalog })
          } else {
            // Reapply only manual toggles to the fresh list. Never detach a link
            // added in another tab simply because it was absent from the old list.
            let selected = state.selected
            if (doc && state.page === 'assign') {
              const before = new Set(state.doc.workspaces.map(w => w.workspaceId))
              const wanted = new Set(selected)
              selected = workspaceChoices(catalog, doc).filter(w => before.has(w.workspaceId) !== wanted.has(w.workspaceId)
                ? wanted.has(w.workspaceId) : w.linked).map(w => w.workspaceId)
            }
            update({ catalog, doc: doc ?? null, selected, preview: null, review: null, approvals: [], compared: [], comparison: null })
          }
        }, options)
      }
      return {
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
        snapshot() { return state },
        open() {
          const keepResult = unreadResult
          const keepError = unreadError
          unreadResult = null
          unreadError = ''
          close()
          if (!state.pending) return refresh({ keepResult, keepError })
        },
        close,
        refresh() { return refresh() },
        dismissResult(result) {
          if (state.result === result && result?.complete) update({ result: null })
        },
        back() {
          if (state.pending === 'commit') return
          if (state.review) {
            stop()
            if (state.page === 'delete') {
              update({ ...reset, page: 'list', catalog: state.catalog, result: state.result, pending: '', error: '' })
            } else {
              update({ ...state, review: null, approvals: [], compared: [], comparison: null, pending: '', error: '' })
            }
          } else close()
        },
        go(page) {
          if (state.pending) return
          if (page === 'add' && !state.catalog) return update({ error: 'olderHost' })
          update({ ...reset, page, result: null })
        },
        empty() {
          if (state.pending) return
          if (!state.catalog) return update({ error: 'olderHost' })
          if (parked) return update({ error: 'draftBusy' })
          editForm('', '')
        },
        local(file) {
          if (state.pending) return
          if (!state.catalog) return update({ error: 'olderHost' })
          if (file && !parked) return run('local', () => importText(file), content => editForm(normalizeName(file.name.replace(/\.md$/i, '')), content))
        },
        importWorkspace(workspaceId) {
          if (state.pending) return
          if (!state.catalog) return update({ error: 'olderHost' })
          if (!parked && !state.form) return send({ action: 'workspace', workspaceId }, doc => editForm(normalizeName(doc.name), doc.content))
        },
        read(id, mode) {
          if (state.pending) return
          if (mode !== 'view' && parked) return update({ error: 'draftBusy' })
          if (mode === 'view' && state.preview?.id === id) return update({ preview: null })
          update({ preview: null })
          return send({ action: 'document', id }, doc => {
            if (doc.revision !== state.catalog.revision) throw new Error('stale')
            if (mode === 'view') return update({ preview: doc })
            if (mode === 'copy') return editForm(uniqueName(doc.name), doc.content)
            editForm(doc.name, doc.content, doc.id, doc.revision)
          })
        },
        type(patch) {
          if (!state.form || state.review || state.pending) return
          const form = { ...state.form, ...patch }
          form.dirty = form.id
            ? form.name !== form.originalName || form.content !== form.originalContent
            : Boolean(form.name || form.content)
          update({ form, error: '' })
        },
        resume() {
          if (!parked || state.pending) return
          const form = parked
          parked = null
          update({ ...reset, page: 'edit', form, result: null })
        },
        discard(confirm) {
          if (state.pending) return
          if (confirm === undefined) return update({ discard: true })
          if (confirm) parked = null
          update({ discard: false })
        },
        save(asNew = false) {
          if (state.pending) return
          if (!state.catalog) return update({ error: 'olderHost' })
          const { id, content, revision } = state.form
          let { name } = state.form
          if (asNew) name = uniqueName(name.trim())
          return check({ op: 'save', id: asNew ? null : id, name, content,
            revision: asNew || !id ? state.catalog.revision : revision })
        },
        assign(doc) {
          if (state.pending) return
          update({ ...reset, page: 'assign', doc, selected: doc.workspaces.map(w => w.workspaceId), result: null })
        },
        select(ids) {
          if (!state.pending && !state.review) update({ selected: [...new Set(ids)], error: '' })
        },
        selectAll(on) {
          if (state.page !== 'assign' || state.pending || state.review) return
          // A bulk change must not forget an unregistered workspace.
          const selected = new Set(state.selected)
          for (const { workspaceId } of state.catalog.workspaces) {
            if (on) selected.add(workspaceId)
            else selected.delete(workspaceId)
          }
          update({ selected: [...selected], error: '' })
        },
        sync() {
          return check({ op: 'assign', id: state.doc.id, workspaceIds: state.selected, revision: state.catalog.revision })
        },
        remove(doc) {
          if (state.pending) return
          update({ ...reset, page: 'delete', doc, preview: null, result: null })
          return check({ op: 'delete', id: doc.id, revision: state.catalog.revision })
        },
        compare(id) {
          if (state.pending) return
          if (state.comparison?.id === id) return update({ comparison: null })
          update({ comparison: null })
          return send({ action: 'compare', token: state.review.token, workspaceId: id }, value => {
            update({ comparison: { ...value, id }, compared: [...new Set([...state.compared, id])] })
          })
        },
        approve(id, on) {
          const item = state.review?.items.find(item => item.id === id)
          if (!item || item.error || state.pending || (item.compareRequired !== false && !state.compared.includes(id))) return
          const approvals = state.approvals.filter(item => item !== id)
          if (on) approvals.push(id)
          update({ approvals })
        },
        commit() {
          if (!canCommit(state)) return
          const { op, token, items } = state.review
          const form = state.form
          return send({ action: 'commit', token, approvals: state.approvals }, response => {
            if (!response.catalog || !Array.isArray(response.results)) throw new Error('lost')
            if (form) parked = null
            // Older hosts include the previous rule only in the review.
            const results = response.results.map(item => ['switchRule', 'reconnectSwitch'].includes(item.kind) && !item.previous
              ? { ...item, previous: items.find(row => row.id === item.id)?.previous } : item)
            const result = { op, ...response, results }
            if (closedDuringCommit && !response.complete) unreadResult = result
            update({ ...reset, catalog: response.catalog, result })
          })
        },
        dispose() {
          listeners.clear(); stop(); parked = null; closedDuringCommit = false; unreadResult = null; unreadError = ''
          update({ ...reset, pending: '', result: null })
        },
      }
    }

    const css = `
      .lgi-page { color:var(--dsw-alias-label-primary); font-size:14px; line-height:1.5; min-width:0; padding-top:10px; overflow-wrap:anywhere }
      .lgi-page * { box-sizing:border-box }
      .lgi-page h2 { margin:0; font-size:18px; font-weight:600; line-height:26px }
      .lgi-page p { margin:0 }
      .lgi-page .lgi-intro { margin:6px 0 18px; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:20px }
      .lgi-frame { border-radius:8px; border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-2); overflow:hidden }
      .lgi-frame:focus-within { border-color:var(--dsw-alias-label-secondary) }
      .lgi-toolbar, .lgi-head, .lgi-foot, .lgi-row, .lgi-inline { display:flex; align-items:center; justify-content:space-between; gap:10px }
      .lgi-toolbar { flex-wrap:wrap }
      .lgi-head { padding:9px 14px; border-bottom:1px solid var(--dsw-alias-border-l1); flex-wrap:wrap }
      .lgi-page .lgi-card { margin-top:14px; padding:14px; border-radius:8px; background:var(--dsw-alias-bg-layer-2); border:1px solid var(--dsw-alias-border-l2) }
      .lgi-card .lgi-summary { display:flex; align-items:flex-start; gap:12px }
      .lgi-card .lgi-symbol { display:grid; place-items:center; flex:none; width:38px; height:38px; border-radius:8px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-brand-primary) }
      .lgi-card .lgi-scope { flex:1; min-width:0 }
      .lgi-card .lgi-meta { display:flex; flex-wrap:wrap; align-items:center; gap:4px 9px; margin-top:4px; font-size:12px; color:var(--dsw-alias-label-secondary); line-height:18px }
      .lgi-summary .lgi-count { font-weight:400; font-size:13px; color:var(--dsw-alias-label-secondary) }
      .lgi-card .lgi-row { margin-top:18px }
      .lgi-page .lgi-saved { color:var(--dsw-alias-state-success-primary); font-size:13px }
      .lgi-page .lgi-preview { margin-top:16px; border-top:1px solid var(--dsw-alias-border-l2); padding-top:14px }
      .lgi-page .lgi-reading { user-select:text; line-height:1.75; overflow:auto; max-height:46dvh; margin-top:10px; padding-right:4px; white-space:pre-wrap }
      .lgi-reading :is(h3,h4,h5,h6) { margin:16px 0 6px; font-weight:600; line-height:1.5; font-size:15px }
      .lgi-reading h3 { font-size:17px }
      .lgi-reading :is(h5,h6) { font-size:14px }
      .lgi-reading h6 { color:var(--dsw-alias-label-secondary) }
      .lgi-reading :is(p,ul,ol,pre,blockquote) { margin:0 0 8px }
      .lgi-reading :is(ul,ol) { padding-inline-start:22px }
      .lgi-reading ul { list-style:disc }
      .lgi-reading ol { list-style:decimal }
      .lgi-reading li + li { margin-top:4px }
      .lgi-reading li > :is(ol,ul) { margin:4px 0 0 }
      .lgi-reading blockquote { padding-inline-start:12px; border-inline-start:3px solid var(--dsw-alias-border-l2); color:var(--dsw-alias-label-secondary) }
      .lgi-reading :is(pre,code) { background:var(--dsw-alias-bg-layer-1); font:13px/1.6 ui-monospace,monospace; border-radius:5px; padding:2px 4px }
      .lgi-reading pre { padding:10px 12px; white-space:pre-wrap }
      .lgi-reading > :first-child { margin-top:0 }
      .lgi-page textarea { display:block; width:100%; min-width:0; height:clamp(200px, calc(100dvh - 404px), 382px); min-height:146px; resize:vertical; margin:0; border:0; border-radius:0; outline:none; padding:14px 16px; font:14px/1.7 ui-monospace,monospace; color:inherit; caret-color:currentColor; background:var(--dsw-alias-bg-layer-2); tab-size:2; overflow-wrap:anywhere; white-space:pre-wrap; user-select:text }
      .lgi-page textarea::placeholder { color:var(--dsw-alias-label-secondary); opacity:.83 }
      .lgi-foot { flex-wrap:wrap; gap:4px 12px; font-size:12px; line-height:18px; padding:9px 14px; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; border-top:1px solid var(--dsw-alias-border-l1) }
      .lgi-page .lgi-status { display:inline-flex; align-items:center; gap:6px }
      .lgi-status[data-dirty]::before { content:''; width:6px; height:6px; border-radius:50%; background:var(--dsw-alias-state-warn-primary) }
      .lgi-status svg { color:var(--dsw-alias-state-success-primary) }
      .lgi-row { margin-top:14px; flex-wrap:wrap; gap:12px }
      .lgi-inline { justify-content:flex-end; flex-wrap:wrap; gap:8px; margin-left:auto }
      .lgi-page button { display:inline-flex; align-items:center; justify-content:center; padding:6px 12px; gap:6px; font:inherit; font-size:13px; line-height:20px; font-weight:500; color:inherit; border:1px solid var(--dsw-alias-border-l2); border-radius:9px; background:transparent; cursor:pointer; min-height:34px; max-width:100% }
      .lgi-page button:hover:enabled { background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-1)); border-color:var(--dsw-alias-label-secondary) }
      .lgi-page button:focus-visible, .lgi-page summary:focus-visible, .lgi-page .lgi-compare pre:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px }
      .lgi-page button:disabled { opacity:.48; cursor:default }
      .lgi-page .lgi-save, .lgi-page .lgi-save:enabled:hover { color:var(--dsw-alias-bg-base); background:var(--dsw-alias-brand-primary); border:1px solid transparent; min-width:78px; padding-inline:16px }
      .lgi-page .lgi-save:enabled:hover { opacity:.86 }
      .lgi-page .lgi-icon { min-height:28px; width:28px; flex:none; padding:5px; border-color:transparent; color:var(--dsw-alias-label-secondary) }
      .lgi-page .lgi-plain { border-color:transparent; color:var(--dsw-alias-label-secondary) }
      .lgi-page .lgi-note { margin-top:10px; font-size:13px; line-height:20px; color:var(--dsw-alias-label-secondary) }
      .lgi-page .lgi-failure, .lgi-page .lgi-delete { color:var(--dsw-alias-state-error-primary) }
      .lgi-page .lgi-confirm { border-left:3px solid var(--dsw-alias-state-warn-primary); padding-left:12px; margin-top:14px; font-size:13px }
      .lgi-page .lgi-confirm .lgi-inline { margin-top:10px }
      .lgi-page .lgi-disk { margin-top:6px; max-height:140px; padding:10px 12px; border-radius:8px; border:1px solid var(--dsw-alias-border-l2); overflow:auto; white-space:pre-wrap; font:13px/1.6 ui-monospace,monospace; user-select:text }
      .lgi-page details { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; margin-top:16px }
      .lgi-page summary { cursor:pointer; width:fit-content }
      .lgi-page details p { margin-top:6px }
      .lgi-page .lgi-rule-list, .lgi-page .lgi-review-list { display:grid; grid-template-columns:minmax(0,1fr); gap:10px; margin-top:14px }
      .lgi-page .lgi-rule { padding:12px 14px; border:1px solid var(--dsw-alias-border-l2); border-radius:8px; background:var(--dsw-alias-bg-layer-2) }
      .lgi-page .lgi-rule-actions { display:flex; justify-content:flex-end; align-items:center; gap:6px; flex-wrap:wrap; margin-top:10px }
      .lgi-page .lgi-chip { display:inline-flex; align-items:center; max-width:100%; padding:2px 7px; border:1px solid var(--dsw-alias-border-l1); border-radius:6px; color:var(--dsw-alias-label-secondary); font-size:12px; overflow-wrap:anywhere }
      .lgi-page .lgi-pick, .lgi-page .lgi-approve { display:flex; align-items:flex-start; gap:10px; min-width:0; padding:8px; font-size:13px; cursor:pointer; border-radius:7px }
      .lgi-page .lgi-pick input, .lgi-page .lgi-approve input { flex:none; width:17px; height:17px; margin:2px 0 0; accent-color:var(--dsw-alias-brand-primary) }
      .lgi-page .lgi-pick-copy { flex:1; min-width:0 }
      .lgi-page .lgi-path { display:block; margin-top:3px; font-size:12px; line-height:18px; color:var(--dsw-alias-label-secondary); user-select:text; overflow-wrap:anywhere }
      .lgi-page .lgi-compare-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; margin-top:12px }
      .lgi-page .lgi-compare { min-width:0; padding:10px; border:1px solid var(--dsw-alias-border-l2); border-radius:8px; background:var(--dsw-alias-bg-layer-1) }
      .lgi-page .lgi-compare pre { max-height:260px; overflow:auto; margin:8px 0 0; white-space:pre-wrap; overflow-wrap:anywhere; font:12px/1.6 ui-monospace,monospace; user-select:text }
      .lgi-page .lgi-name { width:100%; min-height:38px; margin:10px 0; padding:8px 10px; border:1px solid var(--dsw-alias-border-l2); border-radius:6px; color:var(--dsw-alias-label-primary); background:var(--dsw-alias-bg-layer-2); font:inherit }
      .lgi-page .lgi-issues { margin:8px 0 0; padding-inline-start:22px; color:var(--dsw-alias-state-error-primary) }
      .lgi-page .lgi-issues li + li { margin-top:6px }
      .lgi-page .lgi-doc-head { display:flex; align-items:center; gap:4px }
      .lgi-page .lgi-doc-name { min-width:0; margin-right:auto; border:none; padding:2px 0; font-size:15px; font-weight:600; text-align:start; overflow-wrap:anywhere }
      .lgi-page .lgi-doc-name:hover:enabled { background:transparent; color:var(--dsw-alias-brand-primary) }
      .lgi-page .lgi-doc-head .lgi-plain { flex:none; padding:4px 8px; min-height:30px }
      .lgi-page .lgi-assign { width:100%; justify-content:flex-start; flex-wrap:wrap; margin-top:4px; border-color:transparent; padding:3px 0; color:var(--dsw-alias-label-secondary); font-weight:400; text-align:start }
      .lgi-page .lgi-assign:hover:enabled { color:var(--dsw-alias-brand-primary); border-color:transparent; background:transparent }
      .lgi-assign .lgi-chip { background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary) }
      .lgi-assign .lgi-chip[data-warning] { color:var(--dsw-alias-state-warn-primary) }
      .lgi-assign .lgi-chip[data-loaded] { color:var(--dsw-alias-state-success-primary) }
      .lgi-assign .lgi-plus { display:grid; flex:none; place-items:center; height:24px; width:24px; color:var(--dsw-alias-brand-primary); border:1px dashed var(--dsw-alias-border-l2); border-radius:6px }
      .lgi-assign:hover .lgi-plus { border-color:currentColor }
      .lgi-page .lgi-empty { margin-top:16px; padding:28px 12px; text-align:center; color:var(--dsw-alias-label-secondary); border:1px dashed var(--dsw-alias-border-l2); border-radius:10px }
      .lgi-page .lgi-feedback { position:sticky; top:8px; z-index:1; height:0; display:flex; align-items:flex-start; justify-content:center; pointer-events:none }
      .lgi-page .lgi-feedback > [role=status] { display:flex; align-items:center; gap:6px; max-width:100%; margin:0; padding:6px 12px; background:var(--dsw-alias-bg-layer-2); border:1px solid var(--dsw-alias-border-l2); border-radius:8px }
      .lgi-page .lgi-dialog { position:fixed; inset:0; padding:0; margin:auto; width:min(480px,calc(100vw - 28px)); max-width:none; max-height:calc(100dvh - 32px); color:inherit; font:inherit; background:var(--dsw-alias-bg-layer-2); border:1px solid var(--dsw-alias-border-l2); border-radius:14px; box-shadow:0 6px 20px var(--dsw-alias-bg-mask-2,transparent) }
      .lgi-dialog::backdrop { background:var(--dsw-alias-bg-mask-1,revert) }
      .lgi-page .lgi-review { width:min(660px,calc(100vw - 28px)) }
      .lgi-sheet { display:flex; flex-direction:column; max-height:min(82dvh,720px); min-width:0 }
      .lgi-page .lgi-dialog-title { flex:none; margin:0; padding:16px 18px 10px; font-size:16px; font-weight:600; line-height:1.5; max-height:22dvh; overflow:auto; outline:none }
      .lgi-sheet-body { overflow:auto; min-height:0; overscroll-behavior:contain; padding:0 14px 12px; font-size:13px }
      .lgi-sheet-body > p { margin:6px 4px }
      .lgi-page .lgi-sheet-foot { flex:none; display:flex; align-items:center; justify-content:flex-end; gap:8px; padding:12px 16px; border-top:1px solid var(--dsw-alias-border-l1); flex-wrap:wrap }
      .lgi-page .lgi-sheet-foot .lgi-note { flex:1; min-width:100px; margin:0; text-align:start }
      .lgi-page .lgi-sheet-foot .lgi-failure { flex-basis:100%; max-height:24dvh; overflow:auto }
      .lgi-page .lgi-sheet-foot .lgi-plain { margin-right:auto; padding-inline:4px }
      .lgi-page .lgi-dialog.lgi-menu { inset:auto; margin:0; width:max-content; max-width:calc(100vw - 20px); border-radius:10px }
      .lgi-menu::backdrop { background:transparent }
      .lgi-menu-items { display:grid; gap:2px; padding:5px; min-width:128px }
      .lgi-page .lgi-menu-items button { border-color:transparent; border-radius:6px; justify-content:flex-start; font-weight:400; padding:7px 10px }
      .lgi-page .lgi-menu-items button:hover:enabled, .lgi-pick:hover { background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-1)); border-color:transparent }
      .lgi-page .lgi-pick { padding:10px 8px; font-size:14px; align-items:center }
      .lgi-pick-copy { text-align:start }
      .lgi-pick-copy small { display:block; font-size:12px; margin-top:2px; color:var(--dsw-alias-label-secondary) }
      .lgi-page .lgi-approve { align-items:center }
      .lgi-page .lgi-approve:has(:disabled) { color:var(--dsw-alias-label-secondary); cursor:default }
      .lgi-page .lgi-dialog input:focus-visible, .lgi-page .lgi-name:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:1px }
      .lgi-page .lgi-sheet-body .lgi-review-list { margin-top:6px }
      .lgi-page .lgi-review-list .lgi-rule { padding:10px 12px }
      .lgi-review-list .lgi-rule .lgi-note:not(.lgi-failure) { margin-top:5px; color:var(--dsw-alias-label-primary) }
      .lgi-page .lgi-submit-delete { background:var(--dsw-alias-state-error-primary); color:var(--dsw-alias-bg-base) }
      .lgi-page .lgi-submit-delete:hover:enabled { background:var(--dsw-alias-state-error-primary); opacity:.88 }
      @media(max-width:520px) {
        .lgi-page { padding-top:4px }
        .lgi-page textarea { padding:12px; font-size:16px; height:clamp(210px, 42dvh, 360px) }
        .lgi-page button { min-height:38px }
        .lgi-page .lgi-icon { min-height:32px; width:32px }
        .lgi-page .lgi-compare-grid { grid-template-columns:minmax(0,1fr) }
        .lgi-page .lgi-rule-actions { justify-content:flex-start }
        .lgi-page .lgi-dialog-title { padding:12px 12px 8px; font-size:15px; overflow-wrap:anywhere }
        .lgi-page .lgi-sheet-body { padding-inline:6px }
        .lgi-page .lgi-sheet-foot { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; padding:8px 10px }
        .lgi-page .lgi-sheet-foot > .lgi-note, .lgi-page .lgi-sheet-foot > .lgi-plain { grid-column:1/-1; min-width:0 }
        .lgi-page .lgi-sheet-foot > button { min-width:0; padding-inline:5px; white-space:normal; overflow-wrap:anywhere }
        .lgi-page .lgi-sheet-foot > button:only-of-type { grid-column:2 }
      }
      @media(max-height:480px) {
        .lgi-page .lgi-dialog { overflow:auto; overscroll-behavior:contain }
        .lgi-page .lgi-sheet { max-height:none }
        .lgi-page .lgi-sheet-body, .lgi-page .lgi-dialog-title { max-height:none; overflow:visible }
        .lgi-page .lgi-sheet-foot { position:sticky; bottom:0; background:var(--dsw-alias-bg-layer-2) }
      }
    `

    function glyph(size, path) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: path }))
    }
    function RuleIcon({ size }) {
      return glyph(size, 'M6.5 2.8H14L20 9v10a2.2 2.2 0 0 1-2.2 2.2H6.5A2.3 2.3 0 0 1 4.2 19V5A2.3 2.3 0 0 1 6.5 2.8ZM14 3v6h5.7M8 12.6h8M8 16.4h5')
    }

    function inlineText(text) {
      return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g).map((part, i) => {
        if (i % 2 === 0) return part
        return part.startsWith('`') ? h('code', { key: i }, part.slice(1, -1)) : h('strong', { key: i }, part.slice(2, -2))
      })
    }

    function previewList(block, key) {
      return h(block.kind, { key }, block.items.map((item, i) =>
        h('li', { key: i, value: item.number, style: item.gap ? { paddingTop: item.gap + 'em' } : undefined },
          inlineText(item.text), item.children.map(previewList))))
    }

    function Preview({ text, t }) {
      const blocks = React.useMemo(() => previewBlocks(text), [text])
      if (!text.trim()) return h('p', { className: 'lgi-note' }, t('noRules'))
      return h('div', { className: 'lgi-reading', role: 'region', 'aria-label': t('viewing'), tabIndex: 0 },
        blocks === null ? h(React.Fragment, null, h('p', { className: 'lgi-note' }, t('plain')), h('pre', null, text))
          : blocks.map((block, key) => {
            if (block.kind === 'pre') return h('pre', { key }, block.lines.join('\n'))
            if (block.kind === 'gap') return h('div', { key, 'aria-hidden': true, style: { height: block.lines + 'em' } })
            if (block.items) return previewList(block, key)
            return h(block.kind, { key }, inlineText(block.text))
          }))
    }

    function Card({ editor, state, t, count, actionRef }) {
      const { summary, pending, saved, error, hasDraft, mode, preview } = state
      const viewing = mode === 'view'
      const locked = Boolean(pending)
      const modified = Number.isFinite(summary?.modifiedAt) && new Date(summary.modifiedAt)
      const status = pending === 'save' ? 'saving' : pending === 'status' ? 'loading'
        : summary?.status ?? 'unknown'
      return h('div', { className: 'lgi-card', 'aria-busy': locked },
        h('div', { className: 'lgi-summary' },
          h('div', { className: 'lgi-symbol' }, h(RuleIcon, { size: 22 })),
          h('div', { className: 'lgi-scope' },
            h('strong', null, t('scope')),
            count != null && h('span', { className: 'lgi-count' }, ' · ', t('count', { count })),
            h('div', { className: 'lgi-meta', role: 'status' },
              h('span', null, t(status)),
              modified && h('time', { dateTime: modified.toISOString() }, t('updated', {
                time: modified.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
              })))),
          h('button', { type: 'button', className: 'lgi-icon', title: t(viewing ? 'reload' : 'statusRetry'),
            'aria-label': t(viewing ? 'reload' : 'statusRetry'), onClick: editor.reload, disabled: locked },
            glyph(16, 'M20 5v6h-6M20 11a8.2 8.2 0 1 0-.9 5.1'))),
        hasDraft && h('p', { className: 'lgi-note lgi-status', 'data-dirty': '' }, t('draft')),
        error && h('p', { className: error === 'legacy' ? 'lgi-note' : 'lgi-note lgi-failure', role: 'alert' }, t(error)),
        h('div', { className: 'lgi-row' },
          saved && h('span', { className: 'lgi-status lgi-saved', role: 'status' }, glyph(15, 'm4 12 5 5L20 6'), t('saved')),
          h('div', { className: 'lgi-inline' },
            h('button', { type: 'button', 'aria-expanded': viewing, onClick: viewing ? editor.collapse : editor.view,
              disabled: locked && !viewing }, t(viewing ? 'collapse' : 'view')),
            h('button', { type: 'button', className: 'lgi-save', ref: actionRef, onClick: editor.beginEdit, disabled: locked },
              t(hasDraft ? 'resume' : 'edit')))),
        viewing && h('div', { className: 'lgi-preview' },
          h('strong', null, t('viewing')),
          hasDraft && h('p', { className: 'lgi-note' }, t('previewHint')),
          pending === 'load' && h('p', { className: 'lgi-note', role: 'status' }, t('loading')),
          preview !== null && h(Preview, { text: preview, t }),
          error && h('button', { type: 'button', onClick: editor.reload }, t('retry'))))
    }

    function NativeEditor({ editor, t, count, back }) {
      const state = React.useSyncExternalStore(editor.subscribe, editor.snapshot)
      const { pending, confirm, error, mode } = state
      const { file, text = '', latest, needsCheck } = state.editor || {}
      const actionRef = React.useRef(null)
      const editing = mode === 'edit'
      const wasEditing = React.useRef(false)
      React.useEffect(() => {
        editor.open()
        return editor.collapse
      }, [editor])
      React.useEffect(() => {
        if (wasEditing.current && !editing && !pending) actionRef.current?.focus()
        if (!pending) wasEditing.current = editing
      }, [editing, pending])
      const dirty = file && file.content !== text
      const canClearExisting = Boolean(file?.revision && !text.trim())
      const target = latest || file
      const bytes = React.useMemo(() => fileBytes(text, target), [text, target])
      const overLimit = target && bytes > target.maxBytes
      const locked = Boolean(pending)
      const blocked = (!dirty && !canClearExisting) || locked || overLimit || Boolean(needsCheck || latest || confirm)
      if (!editing) {
        return h(React.Fragment, null,
          h('div', { className: 'lgi-toolbar' }, h('h2', null, t('native')),
            h('button', { type: 'button', className: 'lgi-plain', onClick: back, disabled: pending === 'save' }, t('backList'))),
          h(Card, { editor, state, t, count, actionRef }))
      }
      const status = pending === 'save' ? 'saving' : pending ? 'loading'
        : error ? 'unknown' : latest ? 'conflict' : dirty ? 'dirty'
          : file?.revision ? 'clean' : 'newFile'
      const button = (label, onClick, className = '', disabled = false) => h('button', {
        type: 'button', className, onClick, disabled: locked || disabled,
      }, t(label))
      function shortcut(event) {
        if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 's') {
          event.preventDefault()
          event.stopPropagation()
          if (!blocked && !event.nativeEvent.isComposing && !event.repeat) editor.save()
        }
      }
      return h('section', { className: 'lgi-native', 'aria-label': t('nativeEditing') },
        h('div', { className: 'lgi-toolbar' },
          h('h2', null, t('nativeEditing')),
          h('button', { type: 'button', className: 'lgi-plain', onClick: editor.collapse, disabled: pending === 'save' }, t('back'))),
        h('p', { className: 'lgi-intro', id: 'lgi-scope' }, t('nativeScope')),
        !file && !error && h('p', { role: 'status' }, t('loading')),
        file && h('div', { className: 'lgi-frame', 'aria-busy': locked },
          h('div', { className: 'lgi-head' },
            h('strong', null, t('rules')),
            h('button', { type: 'button', title: t('reload'), 'aria-label': t('reload'), className: 'lgi-icon', disabled: locked || Boolean(confirm), onClick: editor.reload },
              glyph(16, 'M20 5v6h-6M20 11a8.2 8.2 0 1 0-.9 5.1'))),
          h('textarea', {
            'aria-label': t('rules'), 'aria-describedby': 'lgi-scope', 'aria-keyshortcuts': 'Control+S Meta+S',
            value: text, placeholder: t('example'), readOnly: locked,
            spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off', autoComplete: 'off',
            onChange: event => editor.edit(event.target.value), onKeyDown: shortcut,
          }),
          h('div', { className: 'lgi-foot' },
            h('span', { role: 'status', className: 'lgi-status', 'data-dirty': dirty && !locked ? '' : undefined }, t(status)),
            h('span', null, t('shortcut')))),
        (error || overLimit) && h('div', { className: 'lgi-row' },
          h('p', { className: 'lgi-failure', role: 'alert' }, t(overLimit ? 'large' : error)),
          (!file || needsCheck) && button('retry', editor.beginEdit)),
        !overLimit && bytes >= 60 * 1024 && h('p', { className: 'lgi-note' }, t('warning')),
        latest && h('div', { className: 'lgi-confirm' },
          h('p', { role: 'alert' }, t('changed')),
          h('div', { className: 'lgi-note' }, t('disk')),
          h('div', { tabIndex: 0, role: 'region', 'aria-label': t('disk'), className: 'lgi-disk' }, latest.content || t(latest.revision ? 'empty' : 'missing')),
          !confirm && h('div', { className: 'lgi-inline' }, button('useDisk', editor.reload), button('replace', editor.replace, 'lgi-save', overLimit))),
        confirm && h('div', { className: 'lgi-confirm' },
          h('p', { role: 'alert' }, t(confirm === 'replace' ? 'confirmReplace' : confirm === 'clear' ? 'confirmClear' : 'confirmDiscard')),
          h('div', { className: 'lgi-inline' }, button('cancel', editor.cancel),
            confirm === 'replace' ? button('overwrite', editor.replace, 'lgi-save')
              : confirm === 'clear' ? button('clear', editor.save, 'lgi-save') : button('discard', editor.reload, 'lgi-save'))),
        file && !confirm && !latest && h('div', { className: 'lgi-row' },
          h('div', { className: 'lgi-inline' },
            dirty && button('discard', editor.reload, 'lgi-plain'),
            button(pending === 'save' ? 'saving' : 'save', editor.save, 'lgi-save', blocked))))
    }

    // Native dialogs stay inside this slot while the browser handles top-layer
    // stacking, keyboard focus containment and restoration to the opener.
    function Dialog({ label, anchor, review, dismiss, footer, children }) {
      const ref = React.useRef(null)
      const heading = React.useRef(null)
      const onDismiss = React.useRef(dismiss)
      onDismiss.current = dismiss
      const fromBackdrop = React.useRef(false)
      React.useLayoutEffect(() => {
        const dialog = ref.current
        function position() {
          if (!anchor?.current) return
          const rect = anchor.current.getBoundingClientRect()
          const { width, height } = dialog.getBoundingClientRect()
          const below = rect.bottom + 5
          const top = below + height < window.innerHeight - 8 ? below : rect.top - height - 5
          dialog.style.left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)) + 'px'
          dialog.style.top = Math.max(8, Math.min(top, window.innerHeight - height - 8)) + 'px'
        }
        // Stop native Escape/Tab before document-level modal layers (e.g. Settings shell) handle them.
        function keydown(event) {
          if (event.key === 'Tab') {
            event.stopPropagation()
            return
          }
          if (event.key === 'Escape' && !event.isComposing && !event.ctrlKey && !event.altKey && !event.metaKey) {
            event.preventDefault()
            event.stopPropagation()
            if (!event.repeat) onDismiss.current()
          }
        }
        dialog.showModal()
        heading.current?.focus({ preventScroll: true })
        position()
        dialog.addEventListener('keydown', keydown)
        if (anchor) window.addEventListener('resize', position)
        return () => {
          dialog.removeEventListener('keydown', keydown)
          if (anchor) window.removeEventListener('resize', position)
          dialog.close()
        }
      }, [anchor])
      return h('dialog', {
        ref, className: 'lgi-dialog' + (anchor ? ' lgi-menu' : review ? ' lgi-review' : ''), 'aria-label': label,
        onCancel(event) { event.preventDefault(); event.stopPropagation(); onDismiss.current() },
        onPointerDown(event) { fromBackdrop.current = event.target === event.currentTarget },
        onClick(event) { if (fromBackdrop.current && event.target === event.currentTarget) dismiss() },
      }, anchor ? h('div', { className: 'lgi-menu-items' }, children)
        : h('div', { className: 'lgi-sheet' },
          h('h3', { ref: heading, className: 'lgi-dialog-title', tabIndex: -1 }, label),
          h('div', { className: 'lgi-sheet-body' }, children),
          h('div', { className: 'lgi-sheet-foot' }, footer)))
    }

    function Actions({ label, disabled, items, t, add = false }) {
      const [open, setOpen] = React.useState(false)
      const anchor = React.useRef(null)
      const dismiss = () => setOpen(false)
      return h(React.Fragment, null,
        h('button', { type: 'button', ref: anchor, title: label, 'aria-label': label, 'aria-expanded': open,
          'aria-haspopup': 'dialog', className: add ? 'lgi-save' : 'lgi-icon', disabled, onClick: () => setOpen(true) },
          add ? glyph(16, 'M5 12h14M12 5v14') : glyph(20, 'M5 12h.2M12 12h.2M19 12h.2'), add && label),
        open && h(Dialog, { anchor, label, dismiss }, items.map(([key, action, blocked]) =>
          h('button', { key, type: 'button', disabled: blocked, className: key === 'remove' ? 'lgi-delete' : '',
            onClick(event) {
              // Restore interactivity before opening a file chooser or another dialog.
              event.currentTarget.closest('dialog').close()
              dismiss()
              action()
            } }, t(key)))))
    }

    function RuleCard({ doc, manager, state, pathById, t }) {
      const preview = state.preview?.id === doc.id
      const locked = Boolean(state.pending)
      const view = () => manager.read(doc.id, 'view')
      const priority = link => linkStatus(link) ? 2 : linkHealth(link).warning ? 1 : 0
      const links = [...doc.workspaces].sort((a, b) => priority(b) - priority(a))
      return h('article', { className: 'lgi-rule', 'aria-label': doc.name },
        h('div', { className: 'lgi-doc-head' },
          h('button', { type: 'button', className: 'lgi-doc-name', onClick: view, 'aria-expanded': preview, disabled: locked }, doc.name),
          h('button', { type: 'button', className: 'lgi-plain', onClick: () => manager.read(doc.id, 'edit'), disabled: locked || state.hasDraft }, t('edit')),
          h(Actions, { label: t('ruleActions', { name: doc.name }), disabled: locked, t, items: [
            [preview ? 'collapse' : 'view', view], ['copy', () => manager.read(doc.id, 'copy'), state.hasDraft],
            ['remove', () => manager.remove(doc), state.hasDraft],
          ] })),
        h('button', { type: 'button', className: 'lgi-assign', 'aria-haspopup': 'dialog', disabled: locked || state.hasDraft,
          title: t('chooseFor', { name: doc.name }), onClick: () => manager.assign(doc) },
          h('span', null, t('assign')),
          !links.length && h('span', { className: 'lgi-chip' }, t('unassigned')),
          links.map(link => {
            const item = pathById.get(link.workspaceId)
            const status = linkStatus(link)
            const health = linkHealth(link)
            const tip = [item?.path, ...health.notes.map(code => t(code))].filter(Boolean).join('\n')
            return h('span', {
              key: link.workspaceId, className: 'lgi-chip', title: tip || undefined,
              'data-warning': status || health.warning ? '' : undefined,
              'data-loaded': !status && health.loaded ? '' : undefined,
            },
              [item?.title || link.title || link.workspaceId, status && t(status),
                link.missing && link.outdated && t(link.interrupted ? 'checkLink' : 'outOfDate'),
                ...health.tags.map(code => t(code))].filter(Boolean).join(' · '))
          }),
          h('span', { className: 'lgi-plus' }, glyph(14, 'M5 12h14M12 5v14'))),
        preview && h('div', { className: 'lgi-preview' }, h(Preview, { text: state.preview.content, t })))
    }

    function Manager({ manager, editor, t }) {
      const s = React.useSyncExternalStore(manager.subscribe, manager.snapshot)
      const workspaces = s.catalog?.workspaces ?? []
      const pathById = new Map(workspaces.map(w => [w.workspaceId, w]))
      const fileInput = React.useRef(null)
      const issuesRef = React.useRef(null)
      const locked = Boolean(s.pending)
      const modal = Boolean(s.review || ['assign', 'add', 'delete'].includes(s.page))
      React.useEffect(() => { manager.open(); return manager.close }, [manager])
      React.useEffect(() => {
        if (!s.result?.complete) {
          if (s.result) issuesRef.current?.scrollIntoView({ block: 'nearest' })
          return
        }
        const timer = setTimeout(() => manager.dismissResult(s.result), 3500)
        return () => clearTimeout(timer)
      }, [manager, s.result])
      const button = (label, onClick, className = '', disabled = false) => h('button', {
        type: 'button', className, onClick,
        disabled: (onClick === manager.back ? s.pending === 'commit' : locked) || disabled,
      }, t(s.pending === 'review' && label === 'next' ? 'waiting'
        : s.pending === 'commit' && ['applySave', 'applySync', 'applyDelete'].includes(label) ? 'saving' : label))
      const titleOf = item => pathById.get(item.id)?.title ?? item.title ?? item.id
      const pathOf = item => pathById.get(item.id)?.path || item.id
      const issue = code => t(code === 'changed' ? 'external' : code)
      const errorView = () => s.error && h('div', { className: 'lgi-note lgi-failure', role: 'alert' },
        h('p', null, s.error === 'stale' && s.form?.id && !s.review ? t('staleDraft') : issue(s.error)),
        s.catalog && (['stale', 'expired', 'lost'].includes(s.error)
          || (s.page === 'list' && ['network', 'invalid'].includes(s.error))) && button('recheck', manager.refresh))
      const progress = s.pending && h('p', { className: 'lgi-note', role: 'status' },
        t(s.pending === 'commit' ? 'saving' : s.pending === 'review' ? 'waiting' : 'loading'))
      function draftView() {
        return s.hasDraft && h('div', { className: 'lgi-confirm', role: 'status' },
          h('p', null, t(s.discard ? 'discardDoc' : 'savedDraft')),
          h('div', { className: 'lgi-inline' }, s.discard
            ? h(React.Fragment, null, button('cancel', () => manager.discard(false)), button('confirmDraft', () => manager.discard(true), 'lgi-delete'))
            : h(React.Fragment, null, button('discard', () => manager.discard()), button('resume', manager.resume, 'lgi-save'))))
      }
      function resultView() {
        const result = s.result
        if (!result || result.complete) {
          const message = result ? h('div', { className: 'lgi-saved', role: 'status' }, glyph(15, 'm4 12 5 5L20 6'),
            t(result.op === 'delete' ? 'removed' : result.op === 'assign' ? 'applied' : 'done')) : !modal && progress
          return message && h('div', { className: 'lgi-feedback' }, message)
        }
        const issues = result.results.filter(item => item.error || item.incomplete)
        return h('div', { ref: issuesRef, className: 'lgi-confirm', role: 'alert' }, h('strong', null, t('incomplete')),
          h('ul', { className: 'lgi-issues' }, issues.map(item => h('li', { key: item.id },
            titleOf(item) + ' · ' + pathOf(item) + ' · ' + issue(item.error ?? item.kind)))),
          h('details', null, h('summary', null, t('resultDetail')),
            h('ul', null, result.results.map(item => h('li', { key: item.id },
              titleOf(item) + ' · ' + (item.error ? issue(item.error) : ['switchRule', 'reconnectSwitch'].includes(item.kind) && !item.previous
                ? t('switched') : t(item.kind ?? 'done', { name: item.previous ?? '' })),
              item.backup && h(React.Fragment, null, ' · ', t('backup'), ': ', h('code', null, item.backup)))))))
      }
      function listView() {
        const documents = s.catalog?.documents ?? []
        return h(React.Fragment, null,
          h('div', { className: 'lgi-toolbar' }, h('h2', null, t('title')),
            h('div', { className: 'lgi-inline' },
              h(Actions, { add: true, label: t('add'), disabled: locked || !s.catalog || s.hasDraft, t, items: [
                ['blankDoc', manager.empty], ['importFile', () => fileInput.current?.click()], ['importWorkspace', () => manager.go('add')],
              ] }),
              h('input', { type: 'file', ref: fileInput, accept: '.md,text/markdown,text/plain', hidden: true,
                onChange: event => { const file = event.target.files?.[0]; event.target.value = ''; manager.local(file) } }),
              h(Actions, { label: t('more'), disabled: locked, t, items: [['statusRetry', manager.refresh], ['native', () => manager.go('native')]] }))),
          draftView(), !modal && errorView(), !s.catalog && !locked && button('retry', manager.refresh), resultView(),
          s.catalog && !documents.length && h('p', { className: 'lgi-empty' }, t('noDocuments')),
          h('div', { className: 'lgi-rule-list' }, documents.map(doc => h(RuleCard, { key: doc.id, doc, state: s, pathById, manager, t }))))
      }
      function workspaceDialog() {
        const assigning = s.page === 'assign'
        const rows = workspaceChoices(s.catalog, s.doc)
        const selected = new Set(s.selected)
        const all = workspaces.every(w => selected.has(w.workspaceId))
        const footer = h(React.Fragment, null,
          s.error ? errorView() : s.pending !== 'review' && progress,
          assigning && workspaces.length > 1 && button(all ? 'deselectAll' : 'selectAll', () => manager.selectAll(!all), 'lgi-plain'),
          button('cancel', manager.back), assigning && button('next', manager.sync, 'lgi-save', !selected.size && !s.doc.workspaces.length))
        return h(Dialog, { key: 'picker', label: assigning ? t('chooseFor', { name: s.doc.name }) : t('importWorkspace'), dismiss: manager.back, footer },
          !rows.length && h('p', { className: 'lgi-note' }, t('noWorkspaces')),
          rows.map(row => {
            const id = row.workspaceId
            const checked = selected.has(id)
            const info = row.missing ? t('previousMissing') : row.otherRule ? t('assignedTo', { name: row.otherRule })
              : row.linked && !checked ? t('unlink') : ''
            const description = h('span', { className: 'lgi-pick-copy' }, row.title || row.path || id,
              row.showPath && h('code', { className: 'lgi-path' }, row.path ?? id), info && h('small', null, info))
            const props = { className: 'lgi-pick', key: id, title: row.path }
            if (!assigning) return h('div', props, description, button('importOriginal', () => manager.importWorkspace(id)))
            return h('label', props, h('input', { type: 'checkbox', checked, disabled: locked,
              onChange: event => manager.select(event.target.checked ? [...s.selected, id] : s.selected.filter(value => value !== id)) }), description)
          }))
      }
      function reviewRow(item) {
        const comparison = s.comparison?.id === item.id ? s.comparison : null
        const mustCompare = item.compareRequired !== false && !s.compared.includes(item.id)
        const metadataOnly = ['orphanKeep', 'orphanForget', 'unavailableKeep', 'unavailableForget', 'largeKeep', 'largeForget', 'largeSkip'].includes(item.kind)
        const approval = t(metadataOnly ? 'orphanAllow' : mustCompare ? 'compareFirst' : 'allow')
        const identity = titleOf(item) + ' · ' + pathOf(item)
        return h('div', { className: 'lgi-rule', key: item.id, role: 'group', 'aria-label': identity },
          h('strong', null, titleOf(item)), h('code', { className: 'lgi-path' }, pathOf(item)),
          h('p', { className: item.error ? 'lgi-note lgi-failure' : 'lgi-note' },
            item.error ? issue(item.error) : t(item.kind, { name: item.previous ?? '' }), item.changed ? ' · ' + t(item.interrupted ? 'interrupted' : 'external') : ''),
          !item.error && (!metadataOnly || item.needsApproval) && h('div', { className: 'lgi-rule-actions' },
            !metadataOnly && button(comparison ? 'hide' : 'compare', () => manager.compare(item.id)),
            item.needsApproval && h('label', { className: 'lgi-approve' },
              h('input', { type: 'checkbox', checked: s.approvals.includes(item.id), disabled: locked || mustCompare,
                'aria-label': approval + ' · ' + identity, onChange: event => manager.approve(item.id, event.target.checked) }),
              h('span', null, approval))),
          comparison?.formatOnly && h('p', { className: 'lgi-note', role: 'status' }, t('formatOnly')),
          comparison && h('div', { className: 'lgi-compare-grid' }, ['before', 'after'].map(side =>
            h('div', { className: 'lgi-compare', key: side }, h('strong', null, t(side)),
              h('pre', { tabIndex: 0, role: 'region', 'aria-label': t(side) }, comparison[side] ?? t('absent'))))))
      }
      function reviewDialog() {
        const deleting = s.page === 'delete'
        const items = reviewItems(s.review?.items ?? [])
        const blocked = items.some(item => item.error)
        const remaining = items.filter(item => item.needsApproval && !s.approvals.includes(item.id)).length
        const writing = items.some(item => ['createFile', 'replaceFile', 'switchRule', 'reconnect', 'reconnectSwitch', 'updateFile', 'restore', 'archive'].includes(item.kind))
        const submit = deleting ? 'applyDelete' : s.page === 'assign' ? 'applySync' : 'applySave'
        const name = s.review?.name ?? s.doc?.name
        const label = deleting ? t(s.doc.workspaces.length ? 'deleteWarning' : 'deleteNone', { name }) : t('reviewChanges') + ' · ' + name
        const footer = h(React.Fragment, null,
          s.error ? errorView() : locked ? progress : (blocked || remaining > 0) && h('p', { className: 'lgi-note', role: 'status' },
            t(blocked ? 'reviewBlocked' : 'pendingApprovals', { count: remaining })),
          button(deleting ? 'cancel' : 'back', manager.back),
          s.review && button(submit, manager.commit, deleting ? 'lgi-submit-delete' : 'lgi-save', !canCommit(s)))
        return h(Dialog, { key: 'review', label, review: true, dismiss: manager.back, footer },
          !deleting && !items.length && h('p', { className: 'lgi-note' }, t(s.review.items.length ? 'allCurrent' : 'onlyLibrary')),
          writing && h('p', { className: 'lgi-note' }, t('projectWarning')),
          items.length > 0 && h('div', { className: 'lgi-review-list' }, items.map(reviewRow)))
      }
      function editView() {
        const { form } = s
        const { valid, stale, count, notice } = formInfo(form, s.catalog)
        const canSave = valid && form.dirty && !stale && !modal && !locked
        return h(React.Fragment, null,
          h('div', { className: 'lgi-toolbar' }, h('h2', null, t(form.id ? 'editDoc' : 'blankDoc')), button('backList', manager.back, 'lgi-plain')),
          h('input', { className: 'lgi-name', type: 'text', value: form.name, maxLength: 80, 'aria-label': t('name'), placeholder: t('name'),
            readOnly: locked || modal, onChange: event => manager.type({ name: event.target.value }) }),
          h('div', { className: 'lgi-frame' },
            h('div', { className: 'lgi-head' }, h('strong', null, t('rules')), count > 0 && h('small', null, t('sharedHint', { count }))),
            h('textarea', { 'aria-label': t('rules'), 'aria-keyshortcuts': 'Control+S Meta+S', value: form.content,
              placeholder: t('example'), readOnly: locked || modal, spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off', autoComplete: 'off',
              onChange: event => manager.type({ content: event.target.value }), onKeyDown: event => {
                if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 's') {
                  event.preventDefault(); event.stopPropagation()
                  if (canSave && !event.nativeEvent.isComposing && !event.repeat) manager.save()
                }
              } })),
          notice && h('p', { className: notice === 'bytesHint' || notice === 'nameRequired' ? 'lgi-note' : 'lgi-note lgi-failure', role: 'status' }, t(notice)),
          stale && s.error !== 'stale' && h('p', { className: 'lgi-note', role: 'status' }, t('staleDraft')),
          !modal && errorView(), h('div', { className: 'lgi-row' }, h('div', { className: 'lgi-inline' },
            form.id && button('newCopy', () => manager.save(true), '', !valid), button('next', () => manager.save(), 'lgi-save', !canSave))))
      }
      const body = s.page === 'native' ? h(NativeEditor, { editor, t, count: s.catalog ? workspaces.length : null, back: manager.back })
        : s.page === 'edit' ? editView() : listView()
      return h('section', { className: 'lgi-page', 'aria-label': t('title'), 'aria-busy': locked }, h('style', null, css), body,
        modal ? (s.review || s.page === 'delete' ? reviewDialog() : workspaceDialog())
          : s.page === 'edit' && s.pending !== 'review' && progress)
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(id, dictionaries))
        const t = ctx.locale.bind(id)
        const editor = createEditor()
        const manager = createManager()
        ctx.effect(() => editor.dispose)
        ctx.effect(() => manager.dispose)
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({ name: 'settings.section.icon', id }, RuleIcon))
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id, order: 5, locale: id, label: () => t('title'), inject: () => ({ editor, manager }),
        }, Manager))
      },
    }
  },
})
