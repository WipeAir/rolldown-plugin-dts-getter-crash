// A function whose return type is an object type literal containing a getter.
// The emitted declaration is:
//
//   declare function makeBox(): { get value(): number };
//
// Generating that declaration crashes: the accessor nested inside a type literal
// that sits in the function's signature is what trips the plugin's transformer.
//
// A method instead of a getter (`{ value(): number }`) does NOT crash, and a
// plain class getter does NOT crash — it has to be an accessor inside a type
// literal in a signature position.
export function makeBox(): { get value(): number } {
	return {
		get value() {
			return 1;
		},
	};
}
