.PHONY: ci ci-fast test demo serve golden
ci:
	ci/run.sh
ci-fast:
	ci/run.sh --fast
test:
	node --test "test/*.test.js"
demo:
	node bin/split.js examples/tuesday-five-a-side.csv --teams 2 --seed demo
serve:
	node scripts/serve.js
golden:
	UPDATE=1 ci/e2e.sh
