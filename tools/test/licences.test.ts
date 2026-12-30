/** Whose work is inside the app, and what they want us to pass on. */
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { ALLOWED, notice, reachable } from '../licences.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const GENERAL = join(root, 'tools/licences/texts');

describe('reachable', () => {
  const inside = (packages: Record<string, object>) => reachable({ packages }, 'apps/mobile').sort();
  const needs = (...names: string[]) => ({ dependencies: Object.fromEntries(names.map((name) => [name, '*'])) });

  it('takes the nearest package upwards, as Node does', () => {
    const packages = {
      'apps/mobile': needs('paint', 'wool'),
      'apps/mobile/node_modules/wool': needs('brush'),
      'node_modules/paint': needs('brush'),
      'node_modules/paint/node_modules/brush': needs('hair'),
      'node_modules/brush': {},
      'node_modules/wool': needs('sheep'),
      'node_modules/hair': {},
      'node_modules/sheep': {},
    };
    expect(inside(packages)).toEqual([
      'apps/mobile/node_modules/wool',
      'node_modules/brush',
      'node_modules/hair',
      'node_modules/paint',
      'node_modules/paint/node_modules/brush',
    ]);
  });

  it('goes through our own packages without naming them, and comes to an end in a circle', () => {
    const packages = {
      'apps/mobile': needs('@game/core'),
      'packages/core': needs('@game/words', 'maths'),
      'packages/words': needs('@game/core', 'letters'),
      'packages/core/node_modules/maths': needs('letters'),
      'node_modules/@game/core': { link: true, resolved: 'packages/core' },
      'node_modules/@game/words': { link: true, resolved: 'packages/words' },
      'node_modules/letters': needs('letters'),
      'node_modules/maths': {},
    };
    expect(inside(packages)).toEqual(['node_modules/letters', 'packages/core/node_modules/maths']);
  });

  it('leaves out what only builds the app, and everything that is not on every machine', () => {
    const tools = [
      '@babel/core',
      '@expo/cli',
      '@expo/config-plugins',
      '@expo/metro-runtime',
      '@react-native/babel-preset',
      '@react-native/codegen',
      '@react-native/community-cli-plugin',
      '@react-native/dev-middleware',
      '@react-native/gradle-plugin',
      '@types/react',
      'babel-preset-expo',
      'hermes-compiler',
      'hermes-parser',
      'metro',
      'metro-runtime',
      'react-devtools-core',
    ];
    const packages = {
      'apps/mobile': {
        ...needs(...tools, '@babel/runtime', '@expo/devtools', '@react-native/normalize-colors', 'only-on-a-mac'),
        devDependencies: { tester: '*' },
        optionalDependencies: { faster: '*' },
        peerDependencies: { neighbour: '*' },
      },
      ...Object.fromEntries(tools.map((name) => [`node_modules/${name}`, needs('hammer')])),
      'node_modules/hammer': {},
      'node_modules/@babel/runtime': {},
      'node_modules/@expo/devtools': {},
      'node_modules/@react-native/normalize-colors': {},
      'node_modules/only-on-a-mac': { optional: true },
      'node_modules/tester': {},
      'node_modules/faster': {},
      'node_modules/neighbour': {},
    };
    expect(inside(packages)).toEqual([
      'node_modules/@babel/runtime',
      'node_modules/@expo/devtools',
      'node_modules/@react-native/normalize-colors',
    ]);
  });

  it('says who needs a package that the lock file does not know', () => {
    expect(() => inside({ 'apps/mobile': needs('ghost') })).toThrow('does not know "ghost", which apps/mobile needs');
  });
});

describe('notice', () => {
  it('separates the owners from the text and keeps the paragraphs', () => {
    const file = `The MIT License (MIT)\r
\r
Copyright (c) 2019   Ana  López <ana@example.com>
© 2021 Example Ltd.

Permission is hereby granted, free of charge,
   to any person obtaining a copy


The above copyright notice and this permission notice shall be included
in all copies.
`;
    expect(notice(file)).toEqual({
      owners: ['Copyright (c) 2019   Ana  López <ana@example.com>', '© 2021 Example Ltd.'],
      text: [
        'The MIT License (MIT)',
        'Permission is hereby granted, free of charge, to any person obtaining a copy',
        'The above copyright notice and this permission notice shall be included in all copies.',
      ].join('\n\n'),
    });
  });

  it.each([
    'Copyright 2014-present Example, Inc.',
    'Copyright (C) 2006 James Example',
    'Copyright: (c) 2020, Example',
    'Copyright © 2010-2022  Example, Inc.',
    'Copyright 2009–2014 Contributors. All rights reserved.',
    'Copyright (c) [2015-2016] [Example]',
    'Copyright Mathias Example <https://mathias.example/>',
    'Copyright <2020> <Example>',
    'TypeScript port Copyright Isaac Example, and Contributors',
    'pngjs2 original work Copyright (c) 2015 Luke Example',
    'The GIFLIB distribution is Copyright (c) 1997  Eric S. Example',
    '(C) 1995-2026 Jean-loup Example and Mark Example',
  ])('names "%s" exactly like that', (line) => {
    expect(notice(`\uFEFF${line}\n\nDo what you like.`)).toEqual({ owners: [line], text: 'Do what you like.' });
  });

  it.each([
    'THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"',
    'Copyright and Related Rights.',
    '## Copyright',
    '2. Grant of Copyright License. Subject to the terms',
    'Copyright Notice: see above',
    'Copyright [yyyy] [name of copyright owner]',
    '(c) You must retain, in the Source form of any Derivative Works',
    'This software is copyright (C) 1991-2020, and that is all.',
  ])('leaves "%s" in the text', (line) => {
    expect(notice(line)).toEqual({ owners: [], text: line });
  });

  it('gives "All rights reserved" to the owner above it', () => {
    expect(notice('Copyright (c) 2003 Example University.\nAll rights reserved.\n\nRedistribution')).toEqual({
      owners: ['Copyright (c) 2003 Example University. All rights reserved.'],
      text: 'Redistribution',
    });
  });

  it('takes away the marks of a comment and of a list, but not the points of a licence', () => {
    const file = '// * Copyright (c) 2018 Example\n//\n// Redistribution is\n// permitted.\n//\n// * Neither the name';
    expect(notice(file)).toEqual({
      owners: ['Copyright (c) 2018 Example'],
      text: 'Redistribution is permitted.\n\n* Neither the name',
    });
  });

  it('leaves out a line that is only drawn', () => {
    const file = 'Example License\n===============\n\nCopyright 2001 Ana\n---\nDo what you like.\n--- But ask ---';
    expect(notice(file)).toEqual({
      owners: ['Copyright 2001 Ana'],
      text: 'Example License\n\nDo what you like. --- But ask ---',
    });
  });

  it('does not take an empty form for an owner', () => {
    expect(notice('Copyright (c) <year> <copyright holders>\n\nPermission').owners).toEqual([]);
  });
});

describe('npm run licences', () => {
  const homes: string[] = [];
  afterAll(() => {
    for (const home of homes) rmSync(home, { recursive: true, force: true });
  });

  const MIT = 'Permission is hereby granted, free of charge.\n\nThe above copyright notice shall be included.';
  type Installed = { license?: string; author?: unknown; needs?: string[]; files?: Record<string, string> };

  /** A small game with the real tool. Three packages are always there, because the tool knows them by name. */
  function game(installed: Record<string, Installed>, byHand: Record<string, object[]> = {}) {
    const home = realpathSync(mkdtempSync(join(tmpdir(), 'licences-')));
    homes.push(home);
    const put = (file: string, text: string) => {
      mkdirSync(dirname(join(home, file)), { recursive: true });
      writeFileSync(join(home, file), text);
    };
    const all: Record<string, Installed> = {
      '@expo/cli': { license: 'MIT' },
      '@react-native/js-polyfills': { license: 'MIT' },
      '@reactvision/viro-web-renderer': { license: 'MIT' },
      ...installed,
    };
    const packages: Record<string, object> = {
      'apps/mobile': { dependencies: Object.fromEntries(Object.keys(installed).map((name) => [name, '*'])) },
    };
    for (const [name, { license, author, needs = [], files = {} }] of Object.entries(all)) {
      const dependencies = Object.fromEntries(needs.map((other) => [other, '*']));
      packages[`node_modules/${name}`] = { version: '1.0.0', license, dependencies };
      put(`node_modules/${name}/package.json`, JSON.stringify({ name, license, author }));
      for (const [file, text] of Object.entries(files)) put(`node_modules/${name}/${file}`, text);
    }
    put('package-lock.json', JSON.stringify({ packages }));
    cpSync(join(root, 'tools/licences.mjs'), join(home, 'tools/licences.mjs'));
    cpSync(GENERAL, join(home, 'tools/licences/texts'), { recursive: true });
    put('tools/licences/by-hand.json', JSON.stringify(byHand));
    for (const folder of ['docs', 'apps/mobile/assets']) mkdirSync(join(home, folder), { recursive: true });

    const run = (...options: string[]) => {
      const { status, stdout, stderr } = spawnSync(process.execPath, [join(home, 'tools/licences.mjs'), ...options], {
        encoding: 'utf8',
      });
      return { status, said: `${stdout}${stderr}`.trim() };
    };
    const data = () => JSON.parse(readFileSync(join(home, 'apps/mobile/assets/licences.data'), 'utf8')) as Data;
    const part = (name: string) => {
      const { parts, texts } = data();
      const found = parts.filter((each) => each.name === name);
      return found.map(({ licence, owners, text }) => ({ licence, owners, text: texts[text] }));
    };
    return { home, put, run, data, part };
  }

  it('writes both files and then has nothing more to say', () => {
    const { home, put, run, part } = game({
      zebra: { license: 'MIT', files: { LICENSE: `MIT License\n\nCopyright (c) 2019 Zoe\n\n${MIT}` } },
    });
    expect(run('--check')).toEqual({
      status: 1,
      said: ['docs/THIRD_PARTY.md', 'apps/mobile/assets/licences.data']
        .map((file) => `${file} is out of date. Run: node tools/licences.mjs`)
        .join('\n'),
    });
    expect(run()).toEqual({ status: 0, said: '' });
    expect(run('--check')).toEqual({ status: 0, said: '' });
    expect(part('zebra')).toEqual([
      { licence: 'MIT', owners: ['Copyright (c) 2019 Zoe'], text: `MIT License\n\n${MIT}` },
    ]);
    expect(readFileSync(join(home, 'docs/THIRD_PARTY.md'), 'utf8')).toContain('| zebra | 1.0.0 | MIT |');

    put('node_modules/zebra/LICENSE', `MIT License\n\nCopyright (c) 2020 Zoe\n\n${MIT}`);
    expect(run('--check')).toEqual({
      status: 1,
      said: 'apps/mobile/assets/licences.data is out of date. Run: node tools/licences.mjs',
    });
  });

  it('names a package without a licence file too, with the text of its licence', () => {
    const { run, part } = game({
      signed: { license: 'ISC', author: 'Felix Example <felix@example.com> (https://felix.example)' },
      team: { license: 'MIT', author: { name: 'Flow Team', email: 'flow@example.com' } },
      quiet: {
        license: 'MIT',
        files: {
          'index.js': "module.exports = require('./src');",
          'src/index.js': '/**\n * Copyright (c) Quiet, Inc.\n */\n/* Copyright 2001 Guest */',
        },
      },
      nobody: { license: 'MIT', files: { 'README.md': 'Copyright (c) 2001 Readme' } },
      'nobody-known': {
        license: 'BlueOak-1.0.0',
        files: { 'LICENSE.md': '# Blue Oak Model License\n\nVersion 1.0.0' },
      },
    });
    expect(run()).toEqual({ status: 0, said: '' });
    expect(part('signed')).toEqual([
      { licence: 'ISC', owners: ['Felix Example'], text: expect.stringMatching(/^ISC License\n\nPermission to use/) },
    ]);
    expect(part('team')[0]?.owners).toEqual(['Flow Team']);
    expect(part('quiet')[0]?.owners).toEqual(['Copyright (c) Quiet, Inc.']);
    expect(part('nobody')).toEqual([
      {
        licence: 'MIT',
        owners: ['nobody'],
        text: expect.stringMatching(/^MIT License\n\nPermission is hereby granted/),
      },
    ]);
    expect(part('nobody-known')[0]).toEqual({
      licence: 'BlueOak-1.0.0',
      owners: ['nobody-known'],
      text: '# Blue Oak Model License\n\nVersion 1.0.0',
    });
  });

  it('refuses a licence that is not allowed, in a package and in what it carries along', () => {
    const { home, run } = game(
      {
        good: { license: '(GPL-3.0 OR MIT)' },
        bad: { license: 'GPL-3.0' },
        both: { license: 'MIT AND GPL-3.0' },
        'any-and-bad': { license: '(MIT OR ISC) AND GPL-3.0' },
        'bad-and-any': { license: 'GPL-3.0 AND (MIT OR ISC)' },
        silent: {},
      },
      { good: [{ name: 'film', licence: 'LGPL-2.1', owners: ['Ana'], address: 'https://film.example' }] },
    );
    const said = [
      'Check by hand: any-and-bad has the licence "(MIT OR ISC) AND GPL-3.0"',
      'Check by hand: bad has the licence "GPL-3.0"',
      'Check by hand: bad-and-any has the licence "GPL-3.0 AND (MIT OR ISC)"',
      'Check by hand: both has the licence "MIT AND GPL-3.0"',
      'Check by hand: silent has the licence "UNKNOWN"',
      'Check by hand: film has the licence "LGPL-2.1"',
    ].join('\n');
    expect(run('--check')).toEqual({ status: 1, said });
    expect(run()).toEqual({ status: 1, said });
    expect(existsSync(join(home, 'apps/mobile/assets/licences.data'))).toBe(false);
  });

  it('looks at every version of a package, and names it once when both have the same notice', () => {
    const { home, put, run, part } = game({
      twice: { license: 'MIT', files: { LICENSE: `Copyright 2019 Tom\n\n${MIT}` } },
      other: { license: 'MIT', needs: ['twice'] },
    });
    const file = join(home, 'package-lock.json');
    const add = (license: string) => {
      const lock = JSON.parse(readFileSync(file, 'utf8')) as { packages: Record<string, object> };
      lock.packages['node_modules/other/node_modules/twice'] = { version: '2.0.0', license };
      writeFileSync(file, JSON.stringify(lock));
      put('node_modules/other/node_modules/twice/package.json', JSON.stringify({ name: 'twice', license }));
      put('node_modules/other/node_modules/twice/LICENSE', `Copyright 2019 Tom\n\n${MIT}`);
    };
    add('GPL-3.0');
    expect(run('--check')).toEqual({ status: 1, said: 'Check by hand: twice has the licence "GPL-3.0"' });
    add('MIT');
    expect(run()).toEqual({ status: 0, said: '' });
    expect(part('twice')).toHaveLength(1);
    expect(readFileSync(join(home, 'docs/THIRD_PARTY.md'), 'utf8')).toContain('| twice | 1.0.0, 2.0.0 | MIT |');
  });

  it('chooses one licence of two, and passes on both when both count', () => {
    const { run, part } = game({
      choice: {
        license: '(MIT OR Apache-2.0)',
        files: {
          LICENSE: 'Copyright 2020 Apache side\n\nApache License',
          'LICENSE-MIT': `Copyright 2020 Mit side\n\n${MIT}`,
        },
      },
      more: {
        license: 'MIT',
        files: { NOTICE: '© 2022 Second', LICENSE: `© 2021 First\n\n${MIT}`, 'license.js': '© 2000 Code' },
      },
    });
    expect(run()).toEqual({ status: 0, said: '' });
    expect(part('choice')).toEqual([{ licence: 'MIT', owners: ['Copyright 2020 Mit side'], text: MIT }]);
    expect(part('more')[0]?.owners).toEqual(['© 2021 First', '© 2022 Second']);
  });

  it('begins with the fonts under the name that people know, then sorts by name', () => {
    const { run, data, part } = game(
      {
        '@expo-google-fonts/noto-sans-2': {
          license: 'MIT AND OFL-1.1',
          files: {
            LICENSE: `Copyright (c) 2020 Expo\n\n${MIT}`,
            LICENSE_FONT: 'Copyright 2019 The Font Authors\n\nOpen Font License',
          },
        },
        zebra: { license: 'MIT' },
        ant: { license: 'MIT' },
      },
      { zebra: [{ name: 'Bear', licence: 'BSL-1.0', address: 'https://bear.example' }] },
    );
    expect(run()).toEqual({ status: 0, said: '' });
    expect(data().parts.map(({ name }) => name)).toEqual([
      'Noto Sans 2',
      '@expo/cli',
      '@react-native/js-polyfills',
      '@reactvision/viro-web-renderer',
      'ant',
      'Bear',
      'zebra',
    ]);
    expect(part('Noto Sans 2')).toEqual([
      {
        licence: 'MIT AND OFL-1.1',
        owners: ['Copyright (c) 2020 Expo', 'Copyright 2019 The Font Authors'],
        text: `${MIT}\n\nOpen Font License`,
      },
    ]);
    expect(part('Bear')[0]?.owners).toEqual(['Bear']);
  });

  it('keeps a text once, unless it says something else', () => {
    const { run, data } = game({
      first: { license: 'MIT', files: { LICENSE: `The MIT License (MIT)\n\n© 1\n\n${MIT}` } },
      second: {
        license: 'MIT',
        files: { 'LICENSE.txt': `(MIT)\n\n© 2\n\n${MIT.replace('hereby ', 'hereby\r\n').replace(/,/g, ' ,')}` },
      },
      third: { license: 'MIT', files: { LICENCE: `MIT License\n\n© 3\nhttps://third.example\n\n${MIT}` } },
    });
    expect(run()).toEqual({ status: 0, said: '' });
    const { parts, texts } = data();
    const place = (name: string) => parts.find((each) => each.name === name)?.text ?? -1;
    expect(place('second')).toBe(place('first'));
    expect(texts[place('third')]).toBe(`MIT License\n\nhttps://third.example\n\n${MIT}`);
  });

  it('wants the list by hand to fit what is in the app', () => {
    const parts = [{ name: 'Bear', licence: 'MIT', address: 'https://bear.example' }];
    const { run } = game(
      {
        silent: { license: 'MIT', files: { 'THIRD-PARTY-LICENSES.md': 'Bear, MIT' } },
        'silent-too': { license: 'MIT', files: { 'ThirdPartyNotices.txt': 'Bear, MIT' } },
        known: { license: 'MIT', files: { 'THIRD-PARTY-LICENSES.md': 'Bear, MIT' } },
      },
      { gone: parts, known: parts },
    );
    expect(run('--check')).toEqual({
      status: 1,
      said: [
        'gone is no longer in the app. Take what it carried along out of tools/licences/by-hand.json',
        'silent brings a list of third parties along. Put them into tools/licences/by-hand.json',
        'silent-too brings a list of third parties along. Put them into tools/licences/by-hand.json',
      ].join('\n'),
    });
  });

  it('asks for npm ci when a package is not there', () => {
    const { home, run } = game({ zebra: { license: 'MIT' } });
    rmSync(join(home, 'node_modules/zebra'), { recursive: true });
    expect(run()).toEqual({ status: 1, said: 'Packages are missing. Run: npm ci' });
  });
});

interface Data {
  parts: { name: string; licence: string; owners: string[]; text: number }[];
  texts: string[];
}

describe('the notices in the app', () => {
  const file = readFileSync(join(root, 'apps/mobile/assets/licences.data'));
  const { parts, texts } = JSON.parse(file.toString('utf8')) as Data;

  it('are small enough to be carried along', () => expect(file.length).toBeLessThan(120_000));

  it('name everybody, each with an owner and a text', () => {
    expect(parts.length).toBeGreaterThan(150);
    expect(
      parts.filter(({ owners, text }) => !owners.length || owners.some((owner) => !owner.trim()) || !texts[text]),
    ).toEqual([]);
    expect(parts.slice(0, 2).map(({ name }) => name)).toEqual(['Baloo 2', 'Nunito']);
    const names = parts.map(({ name }) => name);
    // packages, libraries that they bring along, and code that was copied into them
    const some = ['react-native', '@expo/cli', 'Hermes', 'AndroidX', 'Skia', 'ARCore', 'bezier-easing'];
    expect(names).toEqual(expect.arrayContaining(some));
    expect(names.filter((name) => name.startsWith('@game/'))).toEqual([]);
  });

  it('have no owner that was overlooked in the middle of a text', () => {
    const overlooked = texts.flatMap((text) => text.match(/(?:copyright )?(?:©|\(c\)) ?\d{4}.*/gi) ?? []);
    expect(overlooked).toEqual([expect.stringContaining('© 2015 and 2026 The FreeType Project')]);
  });

  it('do not swear, and neither do our general texts: children play this game', () => {
    const general = readdirSync(GENERAL).map((name) => readFileSync(join(GENERAL, name), 'utf8'));
    expect([...texts, ...general].filter((text) => /fuck|shit/i.test(text))).toEqual([]);
  });
});

it('has a text for every licence that we allow, for whoever brings none along', () => {
  expect(readdirSync(GENERAL).sort()).toEqual([...ALLOWED].map((name) => `${name}.txt`).sort());
});
