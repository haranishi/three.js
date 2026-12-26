import { DataTexture, OrthographicCamera, RedFormat, Scene, WebGLRenderer } from '../../../../../src/Three.js';

export default QUnit.module( 'Renderers', () => {

	QUnit.module( 'WebGL', () => {

		QUnit.module( 'WebGLTextures', () => {

			QUnit.test( 'DataTexture update ranges across rows', ( assert ) => {

				const gl = document.createElement( 'canvas' ).getContext( 'webgl2' );

				if ( gl === null ) {

					assert.ok( true, 'SKIPPED: WebGL 2 is not available.' );
					return;

				}

				const renderer = new WebGLRenderer( { context: gl, canvas: gl.canvas } );
				renderer.setSize( 4, 3 );

				const scene = new Scene();
				const camera = new OrthographicCamera();
				const data = new Uint8Array( 12 );
				const texture = new DataTexture( data, 4, 3, RedFormat );
				scene.background = texture;

				try {

					texture.needsUpdate = true;
					renderer.render( scene, camera );

					// Leave a gap at index 1 and cross both row boundaries.
					data.fill( 255 );
					texture.addUpdateRange( 2, 7 );
					texture.addUpdateRange( 0, 1 );
					texture.needsUpdate = true;
					renderer.render( scene, camera );

					const pixels = new Uint8Array( 4 * 3 * 4 );
					gl.readPixels( 0, 0, 4, 3, gl.RGBA, gl.UNSIGNED_BYTE, pixels );

					const red = pixels.filter( ( _, i ) => i % 4 === 0 );
					assert.deepEqual( Array.from( red ), [ 255, 0, 255, 255, 255, 255, 255, 255, 255, 0, 0, 0 ], 'Only the requested red texels change' );
					assert.strictEqual( texture.updateRanges.length, 0, 'The renderer clears the ranges' );

				} finally {

					texture.dispose();
					renderer.dispose();

				}

			} );

		} );

	} );

} );
