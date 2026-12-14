// Content of the interactive views of the method, taken from the letter (Secs. III-A to III-D, Algorithm 1,
// Eqs. (1)-(5)). Inline maths in $...$, display maths in $$...$$. Numbers come from numbers.tex at build time.

const B = (x) => `<tspan font-weight="700">${x}</tspan>`;      // bold vector in SVG text
const I = (x) => `<tspan font-style="italic">${x}</tspan>`;

// ------------------------------------------------------------------ one decision of the refinement (Fig. 2)
export const BLOCKS = [
  {
    id: 'exec', x: 20, y: 24, w: 210, h: 92, kind: 'exec',
    title: 'Execution', sec: 'robot or simulator',
    lines: ['grasp, move, release;', 'the DLO settles'],
    detail: {
      title: 'Pick-and-place action', sec: 'Sec. III-A, Eq. (1)',
      html: `<p>Each action grasps the DLO at one of $m$ candidate segments, moves the grasped segment in the plane and
        releases it. It is hybrid, a discrete grasp and a continuous motion:</p>
        $$\\a=(\\alpha,\\u),\\quad \\alpha\\in\\{1,\\ldots,m\\},\\quad \\u=(\\Delta x,\\Delta y,\\Delta\\theta).$$
        <p>After the DLO settles, the new centerline $\\s'=f(\\s,\\a)$ is observed. The response $f$ depends on the
        stiffness of the DLO and on its friction with the surface, which neither the policy nor the world model observes.
        On the robot, the gripper grasps segment $\\alpha$ at its midpoint, aligned with the local tangent.</p>`,
    },
  },
  {
    id: 'obs', x: 300, y: 24, w: 420, h: 92, kind: 'obs',
    title: 'Observation', sec: '',
    lines: [`current shape ${B('s')}, goal ${B('g')}`, `centerlines of ${I('n')} = 51 nodes`],
    detail: {
      title: 'Shapes and goal error', sec: 'Sec. III-A, Eq. (2)',
      html: `<p>The DLO is observed as an ordered centerline $\\s\\in\\R^{n\\times 2}$ of $n=51$ nodes, and the goal
        shape $\\g$ is given in the same representation. For two consistently ordered centerlines,</p>
        $$\\E(\\mathbf{x},\\mathbf{y})=\\frac1n\\sum_{i=1}^{n}\\norm{\\mathbf{x}_i-\\mathbf{y}_i}_2 ,$$
        <p>and the <em>goal error</em> after an action is $\\E(\\s',\\g)$. On the robot, the centerline is extracted from the
        wrist-camera image, resampled by arc length to 51 nodes and paired with the goal by index.</p>`,
    },
  },
  {
    id: 'policy', x: 260, y: 188, w: 196, h: 98, kind: 'policy',
    title: 'Policy π', sec: 'frozen',
    lines: ['proposes one action'],
    detail: {
      title: 'Frozen policy', sec: 'Sec. III-B',
      html: `<p>The policy is a black box that proposes the <em>policy action</em></p>
        $$\\a_0=(\\alpha_0,\\u_0)=\\pi(\\s,\\g).$$
        <p>The refinement uses only this one action, whatever the architecture and the inputs of the policy, and keeps
        its grasp $\\alpha_0$. It therefore applies to policies that sample their motion (diffusion, flow) and to
        regression policies that output a single motion. Seven policies are tested in simulation; the real-robot
        experiment uses Geometry–Pointer–Flow (GPF), which combines pointer-based grasp selection with rectified-flow
        motion generation, and MLP behavior cloning (MLP-BC), a regression policy.</p>`,
    },
  },
  {
    id: 'wm', x: 522, y: 188, w: 196, h: 98, kind: 'wm',
    title: 'World model fφ', sec: 'frozen',
    lines: ['predicts the settled shape'],
    detail: {
      title: 'Frozen world model', sec: 'Secs. III-B and IV-A',
      html: `<p>The one-step world model predicts the shape that an action would produce,
        $\\hat{\\s}'=\\fphi(\\s,\\a)$, without access to the goal or to the physical properties of the DLO. A pre-norm
        Transformer over the nodes (width 256, 4 layers, 8 heads) encodes the shape, an MLP
        encodes the action and a two-layer decoder outputs the next centerline. It is trained on the 64,000
        episodes of random interactions that also train the policies, with the shape reached by each recorded action as
        the target.</p>
        <p>Its <em>prediction error</em> $e=\\E\\bigl(\\hat{\\s}',f(\\s,\\a)\\bigr)$ is large: at the policy action it is
        14.56&nbsp;mm on average, more than the mean goal error of 9.16&nbsp;mm that the policy leaves.</p>`,
    },
  },
  {
    id: 'pred', x: 784, y: 188, w: 196, h: 98, kind: 'pred',
    title: 'Predicted goal error', sec: '',
    lines: [`Ê(${B('u')}${'<tspan baseline-shift="sub" font-size="72%">k</tspan>'}), before execution`],
    detail: {
      title: 'Predicted goal error', sec: 'Sec. III-B, Eq. (3)',
      html: `<p>Applying the goal error to the predicted shape gives the <em>predicted goal error</em> of a motion
        $\\u$ at the grasp of the policy, available before the action is executed:</p>
        $$\\Eh(\\u)=\\E\\bigl(\\hat{\\s}'(\\u),\\g\\bigr),\\qquad \\hat{\\s}'(\\u)=\\fphi\\bigl(\\s,(\\alpha_0,\\u)\\bigr).$$
        <p>For the policy action, it is too high in 89% of the single-action states: its values are
        coarse. The refinement uses only the direction of its gradient.</p>`,
    },
  },
  {
    id: 'step', x: 556, y: 356, w: 300, h: 92, kind: 'step',
    title: 'Gradient step', sec: '',
    lines: ['unit length, within the trust region', `${I('K')} = 3 steps`],
    detail: {
      title: 'Gradient step', sec: 'Sec. III-C, Algorithm 1, Eq. (4)',
      html: `<p>The motion is corrected in unit coordinates $\\v=\\D^{-1}\\u$, with
        $\\D=\\operatorname{diag}(\\delta_{xy},\\delta_{xy},\\delta_\\theta)$, $\\delta_{xy}=2$&nbsp;mm and
        $\\delta_\\theta=0.02$&nbsp;rad, so that translation and rotation share one scale. Starting from the
        policy motion $\\v_0$, each gradient step moves one unit down the gradient of the predicted goal error and is
        projected onto the trust region, the ball of radius $\\rho$ centered at $\\v_0$:</p>
        $$\\GM_k=\\nabla_{\\v}\\Eh(\\D\\v_k),\\qquad \\v_{k+1}=\\Pi_\\rho\\!\\left(\\v_k-\\frac{\\GM_k}{\\norm{\\GM_k}_2}\\right).$$
        <p>The gradient comes from automatic differentiation through the model. With $K=3$ steps and
        $\\rho=3$, the refined motion stays within 6&nbsp;mm of pure translation or 0.06&nbsp;rad of
        pure rotation of the policy motion.</p>
        <ul class="tight">
          <li><strong>Unit length:</strong> the steps depend on the model only through the direction of its gradient,
            which a coarse model may indicate correctly even where its predicted shapes are inaccurate.</li>
          <li><strong>Trust region:</strong> the refined motion stays close to the policy motion, a local correction of an
            already reasonable proposal.</li>
        </ul>`,
    },
  },
  {
    id: 'accept', x: 20, y: 356, w: 250, h: 92, kind: 'accept',
    title: 'Acceptance rule', sec: 'closed loop and robot',
    lines: [`execute ${B('a')}<tspan baseline-shift="sub" font-size="72%">K</tspan> if Ê drops by more than τ`],
    detail: {
      title: 'Acceptance rule', sec: 'Sec. III-C',
      html: `<p>In closed loop and on the robot, the refined action $\\a_K=(\\alpha_0,\\u_K)$ is executed if its predicted
        improvement over the policy action exceeds a threshold,</p>
        $$\\Eh(\\u_0)-\\Eh(\\u_K)>\\tau,\\qquad \\tau=0.5\\ \\mathrm{mm},$$
        <p>and the policy action $\\a_0$ otherwise. Since the rule compares two predictions from the same state, it is
        insensitive to any error that the model makes equally for both motions.</p>`,
    },
  },
];

export const EDGES = [
  { id: 'exec-obs', from: 'exec', to: 'obs', d: 'M230,70 H298', label: 'new shape', lx: 264, ly: 62, small: true },
  { id: 'obs-policy', from: 'obs', to: 'policy', d: 'M358,116 V186', label: `${B('s')}, ${B('g')}`, lx: 366, ly: 156, anchor: 'start' },
  { id: 'obs-wm', from: 'obs', to: 'wm', d: 'M620,116 V186', label: B('s'), lx: 628, ly: 156, anchor: 'start' },
  { id: 'obs-pred', from: 'obs', to: 'pred', d: 'M720,70 H882 V186', label: B('g'), lx: 890, ly: 156, anchor: 'start' },
  { id: 'policy-wm', from: 'policy', to: 'wm', d: 'M456,237 H520', label: `${B('a')}<tspan baseline-shift="sub" font-size="72%">0</tspan>`, lx: 488, ly: 229, cls: 'policy' },
  { id: 'wm-pred', from: 'wm', to: 'pred', d: 'M718,237 H782', label: `ŝ′`, lx: 750, ly: 229, cls: 'wm' },
  { id: 'pred-step', from: 'pred', to: 'step', d: 'M930,286 V402 H858', label: '∇Ê_k', lx: 938, ly: 352, anchor: 'start', cls: 'wm', dashed: true, rich: true },
  { id: 'step-wm', from: 'step', to: 'wm', d: 'M620,356 V288', label: `${B('u')}<tspan baseline-shift="sub" font-size="72%">k+1</tspan>`, lx: 628, ly: 328, anchor: 'start', cls: 'refine' },
  { id: 'step-accept', from: 'step', to: 'accept', d: 'M556,402 H272', label: `after ${I('K')} steps: ${B('a')}<tspan baseline-shift="sub" font-size="72%">K</tspan>`, lx: 414, ly: 394, cls: 'refine' },
  { id: 'policy-accept', from: 'policy', to: 'accept', d: 'M300,286 V354', label: `${B('a')}<tspan baseline-shift="sub" font-size="72%">0</tspan>`, lx: 308, ly: 326, anchor: 'start', cls: 'policy', dashed: true },
  { id: 'accept-exec', from: 'accept', to: 'exec', d: 'M110,356 V118', label: 'executed action', lx: 118, ly: 240, anchor: 'start', small: true },
];

export const GROUP = { x: 508, y: 172, w: 484, h: 306, label: `repeated ${'K'} times (Algorithm 1)` };

export const STEPS = [
  { block: 'obs', edge: 'obs-policy', also: ['obs-wm', 'obs-pred'],
    text: 'The current shape $\\s$ and the goal $\\g$ are observed, by the simulator or by the wrist camera of the robot.' },
  { block: 'policy', edge: 'policy-wm',
    text: 'The frozen policy proposes $\\a_0=(\\alpha_0,\\u_0)$ (Algorithm 1, line 1). Its grasp $\\alpha_0$ stays fixed from here on.' },
  { block: 'wm', edge: 'wm-pred',
    text: 'At the grasp $\\alpha_0$, the frozen world model predicts the settled shape $\\hat{\\s}\'(\\u_k)$ of the current motion.' },
  { block: 'pred', edge: 'pred-step',
    text: 'Its distance to the goal is the predicted goal error $\\Eh(\\u_k)$; automatic differentiation through the model gives its gradient with respect to the motion (line 4).' },
  { block: 'step', edge: 'step-wm',
    text: 'One unit step down the gradient, projected onto the trust region (lines 5 to 8), gives the next motion; the loop runs $K=3$ times.' },
  { block: 'accept', edge: 'step-accept', also: ['policy-accept'],
    text: 'After $K$ steps, the refined action $\\a_K=(\\alpha_0,\\u_K)$ is compared with the policy action by the acceptance rule.' },
  { block: 'exec', edge: 'accept-exec', also: ['exec-obs'],
    text: 'The executed action grasps the DLO, moves and releases it; the DLO settles and the next decision starts from the new shape.' },
];

// ------------------------------------------------------------------ the two other views
export const STEP_TEXT = {
  intro: `<p class="lead">The simulated action of Fig. 1 of the letter, at its true scale. Step through the
    $K=3$ gradient steps, or zoom on the goal.</p>`,
  k: [
    `<p><strong>$k=0$, policy action.</strong> The policy proposes the motion drawn in orange. The world model predicts
      the blue shape, far from the shape the DLO reaches in simulation, so the predicted goal error $\\Eh$ is well above
      the true goal error $\\E$.</p>`,
    `<p><strong>$k=1$.</strong> One unit step along $-\\GM$ moves the motion by 2&nbsp;mm in unit
      coordinates. Both $\\Eh$ and $\\E$ decrease.</p>`,
    `<p><strong>$k=2$.</strong> The predicted shape is still far from the reached one, but its change points the same way:
      both errors keep decreasing.</p>`,
    `<p><strong>$k=3=K$, refined action.</strong> The DLO now settles closer to the goal (green). The prediction stays well
      above the true value but decreases with it: coarse predictions, useful gradients.</p>`,
  ],
  zoom: `<p class="note">Zoomed on the stretch where the refinement brings the nodes closest to the goal. The thin
    segments join each node of the reached shape to the goal node with the same index: the goal error $\\E$ is their mean
    length (Eq. (2)), so a shape can lie along the goal curve and still have a large goal error if its nodes are shifted
    along it.</p>`,
};

export const AGREE_TEXT = {
  intro: `<p class="lead">The refinement lowers the goal error only if the descent direction of the model also lowers
    the true goal error. Drag the model direction, or pick a case.</p>`,
  def: `$$\\kappa=\\frac{\\GM^{\\top}\\GS}{\\norm{\\GM}_2\\,\\norm{\\GS}_2}\\in[-1,1]$$
    <p>Both gradients are taken at the policy motion $\\v_0$ with the grasp fixed, in unit coordinates; the simulator
    gradient is measured by central differences from the same state, which is possible only in simulation. To first
    order, $K$ unit steps along $-\\GM$ lower the true goal error by $K\\kappa\\norm{\\GS}_2$, and the
    <em>simulator-gradient step</em>, $\\rho$ units along $-\\GS$, by $\\rho\\norm{\\GS}_2$. With $K=\\rho$, the gain of
    the refinement is expected to be $\\kappa$ times that of the simulator-gradient step (Sec. III-D).</p>`,
};
