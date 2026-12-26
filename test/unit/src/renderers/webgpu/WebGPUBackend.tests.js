import { mrt, vec4 } from 'three/tsl';
import {
	CanvasTarget, HalfFloatType, NodeMaterial, OrthographicCamera, PerspectiveCamera, QuadMesh,
	RendererUtils, RenderTarget, Scene, Sprite, SpriteNodeMaterial, UnsignedByteType
} from 'three/webgpu';
import { getSharedRenderer } from '../../nodes/tsl/gpu-test-utils.js';

export default QUnit.module( 'Renderers', () => {

	QUnit.module( 'WebGPU', () => {

		QUnit.module( 'WebGPUBackend', () => {

			QUnit.test( 'sprite size follows the camera type across canvas targets', async ( assert ) => {

				const renderer = await getSharedRenderer( 'webgpu' );

				if ( renderer === null || renderer.backend.isWebGPUBackend !== true ) {

					assert.ok( true, 'SKIPPED: WebGPU is not available.' );
					return;

				}

				const scene = new Scene();
				const sprite = new Sprite( new SpriteNodeMaterial( { sizeAttenuation: false } ) );
				sprite.position.z = - 10;
				scene.add( sprite );

				const perspective = new PerspectiveCamera( 90, 1, 0.1, 100 );
				const orthographic = new OrthographicCamera( - 2, 2, 2, - 2, 0.1, 100 );
				const targetA = new CanvasTarget( document.createElement( 'canvas' ) );
				const targetB = new CanvasTarget( document.createElement( 'canvas' ) );
				targetA.setSize( 32, 32 );
				targetB.setSize( 32, 32 );

				const context = document.createElement( 'canvas' ).getContext( '2d', { willReadFrequently: true } );
				context.globalCompositeOperation = 'copy';

				function checkSprite( target, camera, coversEdge ) {

					renderer.setCanvasTarget( target );
					renderer.render( scene, camera );
					context.drawImage( target.domElement, 0, 0 );

					// The sprite is 16 pixels wide in perspective and 8 in orthographic projection.
					const center = context.getImageData( 16, 16, 1, 1 ).data[ 0 ];
					const edge = context.getImageData( 22, 16, 1, 1 ).data[ 0 ];
					assert.true( center > 128, `${ camera.type }: sprite covers the center` );
					assert.strictEqual( edge > 128, coversEdge, `${ camera.type }: coverage six pixels from the center` );

				}

				const previousCanvasTarget = renderer.getCanvasTarget();
				const state = RendererUtils.resetRendererState( renderer );

				try {

					renderer.setRenderTarget( null );
					checkSprite( targetA, perspective, true );
					checkSprite( targetB, orthographic, false );
					checkSprite( targetA, perspective, true );

				} finally {

					renderer.setCanvasTarget( previousCanvasTarget );
					RendererUtils.restoreRendererState( renderer, state );
					targetA.dispose();
					targetB.dispose();
					sprite.material.dispose();

				}

			} );

			QUnit.test( 'render pipelines honor the formats of all color attachments', async ( assert ) => {

				const renderer = await getSharedRenderer( 'webgpu' );

				if ( renderer === null || renderer.backend.isWebGPUBackend !== true ) {

					assert.ok( true, 'SKIPPED: WebGPU is not available.' );
					return;

				}

				// both targets share the format of the first attachment

				const targetA = new RenderTarget( 1, 1, { count: 2, type: UnsignedByteType, depthBuffer: false } );
				const targetB = new RenderTarget( 1, 1, { count: 2, type: UnsignedByteType, depthBuffer: false } );
				targetB.textures[ 1 ].type = HalfFloatType;

				const material = new NodeMaterial();
				material.fragmentNode = mrt( { output: vec4( 1 ), data: vec4( 0 ) } );

				const quad = new QuadMesh( material );
				const device = renderer.backend.device;

				device.pushErrorScope( 'validation' );

				for ( const target of [ targetA, targetB ] ) {

					target.textures[ 0 ].name = 'output';
					target.textures[ 1 ].name = 'data';

					renderer.setRenderTarget( target );
					quad.render( renderer );

				}

				const error = await device.popErrorScope();

				assert.strictEqual( error, null, 'No validation error.' );

				renderer.setRenderTarget( null );
				targetA.dispose();
				targetB.dispose();
				material.dispose();

			} );

		} );

	} );

} );
