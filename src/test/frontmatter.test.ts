import assert from 'node:assert/strict';
import test from 'node:test';
import { bodyOf, countLines, parseFrontmatter } from '../frontmatter.js';

test('frontmatter が無い場合は present=false で本文は全体', () => {
	const content = '# Title\n\nBody line 1\nBody line 2';
	const fm = parseFrontmatter(content);
	assert.equal(fm.present, false);
	assert.equal(fm.bodyStartLine, 0);
	assert.equal(fm.name, undefined);
	assert.equal(fm.description, undefined);
	assert.equal(fm.nameLine, -1);
	assert.equal(fm.descriptionLine, -1);
	assert.deepEqual(fm.values, {});
	assert.equal(bodyOf(content, fm), content);
});

test('空文字列は frontmatter なし扱い', () => {
	const fm = parseFrontmatter('');
	assert.equal(fm.present, false);
	assert.equal(fm.bodyStartLine, 0);
	assert.equal(bodyOf('', fm), '');
});

test('name / description の単一行の値と行番号を取得できる', () => {
	const content = [
		'---',
		'name: my-skill',
		'description: Simple single line description',
		'---',
		'# Heading',
		'Body text',
	].join('\n');
	const fm = parseFrontmatter(content);
	assert.equal(fm.present, true);
	assert.equal(fm.name, 'my-skill');
	assert.equal(fm.description, 'Simple single line description');
	assert.equal(fm.nameLine, 1);
	assert.equal(fm.descriptionLine, 2);
	assert.equal(fm.bodyStartLine, 4);
	assert.equal(fm.values.name, 'my-skill');
	assert.equal(fm.values.description, 'Simple single line description');
	assert.equal(bodyOf(content, fm), '# Heading\nBody text');
});

test('引用符付きの値（二重引用符・単一引用符）を外して取得する', () => {
	const content = [
		'---',
		'name: "quoted-name"',
		"description: 'single quoted description'",
		'---',
		'Body',
	].join('\n');
	const fm = parseFrontmatter(content);
	assert.equal(fm.present, true);
	assert.equal(fm.name, 'quoted-name');
	assert.equal(fm.description, 'single quoted description');
	assert.equal(fm.values.name, 'quoted-name');
	assert.equal(fm.values.description, 'single quoted description');
});

test('ブロック形式（|）の継続行を連結する', () => {
	const content = [
		'---',
		'name: block-pipe',
		'description: |',
		'  first line',
		'  second line',
		'---',
		'Body',
	].join('\n');
	const fm = parseFrontmatter(content);
	assert.equal(fm.present, true);
	assert.equal(fm.name, 'block-pipe');
	assert.equal(fm.description, 'first line second line');
	assert.equal(fm.descriptionLine, 2);
	assert.equal(fm.bodyStartLine, 6);
	assert.equal(bodyOf(content, fm), 'Body');
});

test('ブロック形式（>）の継続行を連結し、別キーで継続を止める', () => {
	const content = [
		'---',
		'name: >',
		'  folded',
		'  name',
		'license: MIT',
		'  not-appended',
		'description: >',
		'  line one',
		'  line two',
		'---',
		'Body',
	].join('\n');
	const fm = parseFrontmatter(content);
	assert.equal(fm.present, true);
	assert.equal(fm.name, 'folded name');
	assert.equal(fm.nameLine, 1);
	assert.equal(fm.description, 'line one line two');
	assert.equal(fm.descriptionLine, 6);
	assert.equal(fm.values.license, 'MIT');
	assert.equal(bodyOf(content, fm), 'Body');
});

test('終了行が ... の場合も frontmatter を終える', () => {
	const content = [
		'---',
		'name: dot-end',
		'description: Ends with dots',
		'...',
		'Body after dots',
	].join('\n');
	const fm = parseFrontmatter(content);
	assert.equal(fm.present, true);
	assert.equal(fm.name, 'dot-end');
	assert.equal(fm.description, 'Ends with dots');
	assert.equal(fm.bodyStartLine, 4);
	assert.equal(bodyOf(content, fm), 'Body after dots');
});

test('終了行が無い場合は全体を frontmatter とみなし本文は空', () => {
	const content = [
		'---',
		'name: unclosed',
		'description: No closing marker',
	].join('\n');
	const fm = parseFrontmatter(content);
	assert.equal(fm.present, true);
	assert.equal(fm.name, 'unclosed');
	assert.equal(fm.description, 'No closing marker');
	assert.equal(fm.bodyStartLine, 3);
	assert.equal(bodyOf(content, fm), '');
});

test('name / description 以外のキーも values に入る', () => {
	const content = [
		'---',
		'name: extra-keys',
		'inclusion: fileMatch',
		'fileMatchPattern: "**/*.ts"',
		'custom_key: custom-value',
		'---',
		'Body',
	].join('\n');
	const fm = parseFrontmatter(content);
	assert.equal(fm.present, true);
	assert.equal(fm.values.name, 'extra-keys');
	assert.equal(fm.values.inclusion, 'fileMatch');
	assert.equal(fm.values.fileMatchPattern, '**/*.ts');
	assert.equal(fm.values.custom_key, 'custom-value');
	assert.equal(fm.description, undefined);
	assert.equal(fm.descriptionLine, -1);
});

test('CRLF 改行でもパースでき bodyOf は LF で本文だけを返す', () => {
	const content = [
		'---',
		'name: crlf-skill',
		'description: "CRLF test"',
		'---',
		'Line 1',
		'Line 2',
	].join('\r\n');
	const fm = parseFrontmatter(content);
	assert.equal(fm.present, true);
	assert.equal(fm.name, 'crlf-skill');
	assert.equal(fm.description, 'CRLF test');
	assert.equal(fm.nameLine, 1);
	assert.equal(fm.descriptionLine, 2);
	assert.equal(fm.bodyStartLine, 4);
	assert.equal(bodyOf(content, fm), 'Line 1\nLine 2');
});

test('bodyOf は frontmatter を含まず本文だけを返す', () => {
	const content = '---\nname: sample\ndescription: desc\n---\n\nParagraph 1\nParagraph 2\n';
	const fm = parseFrontmatter(content);
	assert.equal(bodyOf(content, fm), '\nParagraph 1\nParagraph 2\n');
});

test('countLines は空文字列を0、末尾改行も1行分として数える', () => {
	assert.equal(countLines(''), 0);
	assert.equal(countLines('single line'), 1);
	assert.equal(countLines('single line\n'), 2);
	assert.equal(countLines('line 1\nline 2'), 2);
	assert.equal(countLines('line 1\nline 2\n'), 3);
	assert.equal(countLines('line 1\r\nline 2\r\n'), 3);
});
