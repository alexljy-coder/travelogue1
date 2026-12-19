import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {WorldMapPanel} from '../src/components/public/world-map-panel';
test('homepage map can render a lightweight reserved-loading state without server destination data',()=>{
 const html=renderToStaticMarkup(createElement(WorldMapPanel,{}));
 assert.match(html,/Loading the World map/);assert.match(html,/role="status"/);
 assert.doesNotMatch(html,/world-map-stats|Countries|mappedDestinations|view=map/);
});
