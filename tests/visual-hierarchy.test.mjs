import test from 'node:test'
import assert from 'node:assert/strict'

import { makeStyles, SURFACE_ROLES, TOKENS, TYPE_ROLES, STATE_ROLES, COLOR_ROLES, ICON_SIZES, CONTAINER_ROLES } from '../client/src/tokens.js'

test('B-92 文本/表面语义角色：层级含 family/size/weight/lineHeight/letterSpacing/color，阴影只给浮层', () => {
  for (const name of ['pageTitle', 'sectionTitle', 'cardTitle', 'body', 'bodyStrong', 'hint', 'label', 'micro', 'code']) {
    const role = TYPE_ROLES[name]
    assert.ok(role, 'missing type.' + name)
    for (const key of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'color']) assert.ok(role[key] !== undefined, name + '.' + key)
  }
  assert.equal(TYPE_ROLES.pageTitle.fontWeight, TOKENS.weightStrong)
  assert.equal(TYPE_ROLES.pageTitle.fontSize, TOKENS.fontXl)
  assert.equal(TYPE_ROLES.sectionTitle.fontSize, TOKENS.fontLg)
  const px = (role) => Number(String(role.fontSize).match(/(\d+(?:\.\d+)?)px/)[1])
  assert.ok(px(TYPE_ROLES.pageTitle) > px(TYPE_ROLES.sectionTitle))
  assert.ok(px(TYPE_ROLES.sectionTitle) > px(TYPE_ROLES.cardTitle))
  assert.ok(px(TYPE_ROLES.cardTitle) >= px(TYPE_ROLES.body))
  assert.ok(px(TYPE_ROLES.body) > px(TYPE_ROLES.hint))
  assert.ok(px(TYPE_ROLES.hint) > px(TYPE_ROLES.micro))
  assert.ok(px(TYPE_ROLES.pageTitle) / px(TYPE_ROLES.body) >= 1.45)
  assert.equal(TYPE_ROLES.body.lineHeight, TOKENS.lhBody)
  assert.equal(TYPE_ROLES.bodyStrong.fontWeight, TOKENS.weightMedium)
  assert.equal(TYPE_ROLES.hint.color, TOKENS.muted)
  assert.equal(TYPE_ROLES.micro.letterSpacing, '0.02em')
  assert.equal(TYPE_ROLES.code.fontFamily, TOKENS.fontCode)
  assert.equal(SURFACE_ROLES.card.boxShadow, 'none')
  assert.equal(SURFACE_ROLES.cardSelected.boxShadow, 'none')
  assert.equal(SURFACE_ROLES.cardSelected.border, TOKENS.borderWidth + ' solid ' + TOKENS.selectedBorder)
  assert.equal(SURFACE_ROLES.floating.boxShadow, TOKENS.elevationPanel)
  assert.equal(SURFACE_ROLES.modal.boxShadow, TOKENS.elevationProminent)
  assert.equal(STATE_ROLES.hover, TOKENS.hover)
  assert.equal(STATE_ROLES.focus, TOKENS.focusColor)
  assert.equal(COLOR_ROLES.action.fill, TOKENS.accent)
  assert.equal(COLOR_ROLES.interactive.accent, TOKENS.keepAccent)
  assert.equal(COLOR_ROLES.text.primary, TOKENS.text)
  assert.deepEqual(ICON_SIZES, { xs: 12, sm: 14, md: 16, lg: 20 })
  assert.equal(CONTAINER_ROLES.header.borderBottom, TOKENS.borderWidth + ' solid ' + TOKENS.line)
  assert.equal(CONTAINER_ROLES.body.minHeight, 0)
  assert.equal(CONTAINER_ROLES.footer.borderTop, TOKENS.borderWidth + ' solid ' + TOKENS.line)
  assert.equal(CONTAINER_ROLES.groupHeader.borderBottom, undefined)
  const S = makeStyles()
  assert.equal(S.type, TYPE_ROLES); assert.equal(S.surface, SURFACE_ROLES); assert.equal(S.state, STATE_ROLES); assert.equal(S.color, COLOR_ROLES)
  assert.equal(S.icon, ICON_SIZES); assert.equal(S.container, CONTAINER_ROLES)
})
