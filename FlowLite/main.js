/*
代码主要实现功能
1.定义三种流程图节点
2.支持在画布上创建节点
3.支持选中节点
4.支持拖拽节点
5.支持通过锚点创建连接线
6.支持选中连线
7.支持右侧属性面板修改节点内容
8.支持删除节点或连线
9.支持到处json
10.支持导入json
11.支持导出png图片
12.支持流程校验
13.支持撤销与重做
14.支持画布自适应大小变化

具体功能实现如下：
1.节点系统的实现
  定义了一个父类BaseNode，所有节点共有的属性（id,x,y,width,height,color,text,selected,type,anchorRadius）
  三类具体节点StartNode，ProcessNode，DecisionNode继承父类，各节点只需要实现自己的render(ctx)方法即可

  创建节点时并不是直接new BaseNode()而是调用createNodeByType(type,centerX,centerY)方法来实现，此函数依据type类型来对应的决定new StartNode or ProcessNode or DecisionNode创建节点
  创建节点后，调用addNode(node)方法将节点加入node数组，然后setSelectedNode(node)让刚创建的的节点立马被选中，这样节点就出现在画布上了

2.渲染节点的实现
  每个节点都要实现自己的render(ctx)方法，渲染流程如下：

    先画节点本体形状
    再画文字
    如果节点被选中，则画选中框
    如果节点被选中，则画锚点

    即每个子类都会调用this.renderText(ctx),this.renderSelection(ctx),this.renderAnchors(ctx)方法

      StartNode调用drawRoundedRectPath()画圆角矩形
      ProcessNode调用ctx.rect()画矩形
      DecisionNode通过四个顶点画菱形

3.选中节点的实现
  当时鼠标点下的时候，判断点中了什么：节点，锚点，连线，空白区域？
  如果点中了节点，就调用setSelectedNode(clickedNode)方法
  setSelectedNode方法处理如下：

    将所有节点的selected设为false
    把当前点击的节点保存到this.selectedNode
    把他的selected设为true
    然后调用updatePropertyPanel()同步右侧的输入框
    render()立刻重新绘制

  这样后界面就会显示他被选中的效果

4.拖拽节点的实现
  拖拽节点整体有三个事件来实现：

    mouseDown：开始拖拽
    mouseMove：拖拽中更新位置
    mouseUp：结束拖拽

  具体流程如下：

  第一步：按下鼠标
  handleMouseDown(event)中：
    如果点中了节点，设置this.isDragging = true 
    同时记录鼠标相对于节点左上位置的偏移量：
      dragOffsetX = pos.x - clickedNode.x
      dragOffsetY = pos.y - clickedNode.y

  第二布：移动鼠标
  handleMouseMove(event)中：
    如果isDragging = true，则计算新位置：
      newX = pos.x - dragOffsetX
      newY = pos.y - dragOffsetY
    并作边界限制，使得节点不会被移出画布外
    最后将新坐标值赋给：
      this.selectedNode.x = newX
      this.selectedNode.y = newY
    然后render()立马重新绘制

  第三步：松开鼠标
  handleMouseUp()中：
    this.isDragging = false，结束拖拽状态
    如果刚才确实拖动过，就调用 saveHistory() 记录历史

5.锚点连线功能的实现
  连线的核心对象是connection类，记录：
    起点节点id
    起点锚点名
    终点节点id
    终点锚点名
  例如：
    sourceNodeId = 1
    sourceAnchor = "right"
    targetNodeId = 2
    targetAnchor = "left"
  表示从节点 1 的右锚点连到节点 2 的左锚点

  连线创建流程：
    第一步：点击锚点
      handleMouseDown()中如果clickeddAnchor存在：
        this.isConnecting = true
        this.connectionStart = clickedAnchor
        this.tempMousePos = { x: clickedAnchor.x, y: clickedAnchor.y }
      表示进入 正在连线 模式
    
    第二步：拖动鼠标
      handleMouseMove()中如果isConnecting为真：
        更新tempMousePos
        查找当前鼠标位置是不是悬停在某个目标锚点之上
          如果是，就保存到hoverTargetAnchor
        然后render()，并在drawTempConnection()中画一条临时的虚线

    第三步：松开鼠标
      handleMouseUp()中如果正在连线：
        如果起点和目标锚点都有效
          就创建一个新的 Connection(...)
          并放入 this.connections
        然后退出连线模式，重新渲染

6.贝塞尔曲线画法
  Connection.render(ctx, manager)不直接画直线，而是调用getPathPoints(manager)先找到：
    起点锚点坐标
    终点锚点坐标
  然后根据起点锚点和终点锚点方向，自动生成两个控制点：
    cp1x, cp1y
    cp2x, cp2y
  最后使用Canvas API：ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, targetPoint.x, targetPoint.y)画出三次贝塞尔曲线。

7.属性面板修改节点内容的实现
  在 bindEvents()里，给右侧输入控件绑定事件：
    textInput.addEventListener("input", ...)
    colorInput.addEventListener("input", ...)
  当节点被选中后：
    修改文字输入框，会把值写入selectedNode.text
    修改颜色输入框，会把值写入selectedNode.color
  然后马上render()重绘
  当输入结束触发change时，再调用saveHistory()存历史记录
  即：
    input负责实时更新界面
    change负责保存历史记录

8.删除功能的实现
  在bindEvents()里监听window.addEventListener("keydown", ...)
  如果按下的是：
    Delete
    Backspace
  就调用deleteSelectedElement()删除节点
  删除节点时：
    如果有selectedNode，即存在被选中节点：
      从nodes中删掉此节点
      从connections中删掉所有和它相关的连线
      清除选中状态
      重新绘制
      保存历史
  删除连线时：
    如果有selectedConnection，即存在被选中连线：
      从connections中删掉此连线
      清除选中状态
      重新绘制
      保存历史

9.导出导入json的实现
  导出json：
    点击保存按钮时：
      调用manager.exportJSON()
      得到一个普通JS对象
      用JSON.stringify(data, null, 2)转成json字符串
      用Blob创建文件对象
      用URL.createObjectURL(blob)生成临时下载地址
      创建<a>标签并触发点击下载
  导入json
    点击打开按钮时：
      先触发隐藏的文件选择框fileInput.click()
      选文件后触发change
      使用FileReader读取文本
      使用JSON.parse(reader.result)转成对象
      调用manager.importJSON(data)恢复节点和连线

10.撤销重做的实现
  撤销重做用的是 快照 机制，快照即当前流程图的json字符串

  保存历史saveHistory()做的事：
    调用getSnapshot()来获取到当前的json字符串
    如果和上一次的一模一样，就不保存
      否则压入undoStack
      并清空redoStack

  撤销
    undo()的流程：
      弹出当前快照
      放进redoStack
      取undoStack栈顶作为上一个的状态
      调用restoreFromSnapshot(previousSnapshot)

  重做
    redo()的流程：
      从redoStack取出一个快照
      放回undoStack
      调用restoreFromSnapshot(snapshot)

*/
class BaseNode {//所有节点的父类，相当于节点的模板，初始化一个节点对象的基本属性
  constructor(id, x, y, width, height, color = "#4A90E2", text = "节点") {
    this.id = id;//编号
    this.x = x;//位置
    this.y = y;
    this.width = width;//大小
    this.height = height;
    this.color = color;//颜色
    this.text = text;//文字内容
    this.selected = false;//是否被选中
    this.type = "base";//节点类型
    this.anchorRadius = 6;//锚点的小圆半径6
  }

  render(ctx) {/* 具体的图形绘制由子类自己实现 */
    throw new Error("子类必须实现 render(ctx) 方法");
  }

  hitTest(px, py) {/* 判断鼠标点击的位置是否落在节点内部，命中检测，本段为一个矩形节点的检测 */
    return px >= this.x && px <= this.x + this.width && py >= this.y && py <= this.y + this.height;
  }

  renderSelection(ctx) {/* 具体作用，若当前节点被选中，则在外面画一个虚线框表示选中此节点 */
    if (!this.selected) return;//未选中则直接返回即可

    ctx.save();/* 保存当前绘图状态，颜色，线宽，字体，虚线样式，变换矩阵等 */
    ctx.strokeStyle = "#2F80ED";/* 设置描边颜色 */
    ctx.lineWidth = 2;/* 设置线宽 */
    ctx.setLineDash([6, 4]);/* 设置虚线样式，即画6个像素，空4个像素，循环绘制虚线 */
    ctx.strokeRect(this.x - 4, this.y - 4, this.width + 8, this.height + 8);/* 直接画矩形边框，-4 +8 是因为要比原来的框大一点，形成选中框的效果*/
    ctx.restore();/* 恢复之前保存的绘画状态 */
    /* 在canvas修改样式前现保存画笔状态，画完后在恢复画笔状态，这样就不会影响其他的图形 */
  }

  renderText(ctx) {/* 在节点中心画文字 */
    ctx.save();
    ctx.fillStyle = "#ffffff";//文字颜色
    ctx.font = "16px Arial";//设置字体格式
    ctx.textAlign = "center";/* 文字水平居中 */
    ctx.textBaseline = "middle";/* 文字垂直方向按中线对齐 */
    ctx.fillText(this.text, this.x + this.width / 2, this.y + this.height / 2);/* 在指定的位置绘制文字，即节点的中心点坐标上，把节点文字画在图形中心 */
    ctx.restore();
  }

  getAnchors() {//根据节点当前位置和节点的宽和高，动态计算四个锚点坐标
    return {//返回一个对象，top，right，bottom，left表示四个锚点
      top: {
        x: this.x + this.width / 2,
        y: this.y,
      },
      right: {
        x: this.x + this.width,
        y: this.y + this.height / 2,
      },
      bottom: {
        x: this.x + this.width / 2,
        y: this.y + this.height,
      },
      left: {
        x: this.x,
        y: this.y + this.height / 2,
      },
    };
  } 

  renderAnchors(ctx) {//如果节点被选中，则需要绘制四个锚点
    if (!this.selected) return;//未选中直接返回即可

    const anchors = this.getAnchors();//获取四个锚点位置

    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#2F80ED";
    ctx.lineWidth = 2;

    for (const key in anchors) {
      const anchor = anchors[key];//取出当前对应的锚点对象
      ctx.beginPath();//对锚点位置进行画圆弧，表示锚点
      ctx.arc(anchor.x, anchor.y, this.anchorRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  getAnchorAt(px, py) {//判断鼠标有没有点中某个锚点，判断方法采用 x² + y² <= r²
    const anchors = this.getAnchors();
    const hitRadius = this.anchorRadius + 2;//加2扩大判定范围，用户更方便点击锚点

    for (const key in anchors) {
      const anchor = anchors[key];
      const dx = px - anchor.x;//计算鼠标位置到圆心的横向和纵向距离
      const dy = py - anchor.y;

      if (dx * dx + dy * dy <= hitRadius * hitRadius) {//判断方法采用 x² + y² <= r²
        return {
          name: key,
          x: anchor.x,
          y: anchor.y,
        };
      }
    }
    return null;
  }

}

function drawRoundedRectPath(ctx, x, y, width, height, radius) {//绘制圆角矩形的工具函数，不属于哪个类，只负责定义圆角矩形的路径，并不负责填充和线宽等
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);//二次贝塞尔曲线，常用于画圆角
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

class StartNode extends BaseNode {
  constructor(id,x,y,width = 140,height = 70,color = "#8E44AD",text = "开始") {
    super(id, x, y, width, height, color, text);
    this.type = "start";//覆盖父类类型，覆盖为Start类型节点，即圆角矩形的节点
  }

  render(ctx) {//画圆角矩形节点
    ctx.save();

    ctx.fillStyle = this.color;//设置填充色
    ctx.strokeStyle = "#2c3e50";//描边色
    ctx.lineWidth = 1.5;//线宽

    drawRoundedRectPath(ctx, this.x, this.y, this.width, this.height, 18);//用工具函数定义圆角矩形的路径，圆角半径为18
    ctx.fill();//真正把路径画出来，填充内部
    ctx.stroke();//描边

    ctx.restore();
    
    //依次补充
    this.renderText(ctx);//文字
    this.renderSelection(ctx);//选中框
    this.renderAnchors(ctx);//锚点
  }
}

class ProcessNode extends BaseNode {//处理节点，即矩形节点
  constructor(id,x,y,width = 140,height = 70,color = "#4A90E2",text = "处理") {
    super(id, x, y, width, height, color, text);
    this.type = "process";
  }

  render(ctx) {/* 画矩形 */
    ctx.save();

    ctx.fillStyle = this.color;/* 矩形内部填充节点颜色 */
    ctx.strokeStyle = "#2c3e50";/* 深色外边框 */
    ctx.lineWidth = 1.5;/* 线宽1.5 */

    ctx.beginPath();/* 开始一条新路径 */
    ctx.rect(this.x, this.y, this.width, this.height);/* 定义一个矩形路径 */
    ctx.fill();/* 填充内部 */
    ctx.stroke();/* 画边框 */

    ctx.restore();

    this.renderText(ctx);/* 画文字 */
    this.renderSelection(ctx);/* 画选中效果的选中框 */
    this.renderAnchors(ctx);
  }
}

class DecisionNode extends BaseNode {//判断节点，即菱形节点
  constructor(id,x,y,width = 150,height = 90,color = "#E67E22",text = "判断") {
    super(id, x, y, width, height, color, text);
    this.type = "decision";
  }

  render(ctx) {//画菱形，先计算中心点，随后计算四个顶点再连线
    const centerX = this.x + this.width / 2;
    const centerY = this.y + this.height / 2;

    ctx.save();

    ctx.fillStyle = this.color;
    ctx.strokeStyle = "#2c3e50";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(centerX, this.y); //上顶点
    ctx.lineTo(this.x + this.width, centerY); //右顶点
    ctx.lineTo(centerX, this.y + this.height); //下顶点
    ctx.lineTo(this.x, centerY); //左顶点
    ctx.closePath();

    ctx.fill();
    ctx.stroke();

    ctx.restore();

    this.renderText(ctx);
    this.renderSelection(ctx);
    this.renderAnchors(ctx);
  }

  //菱形命中检测，需要额外编写，算出距离菱形中心点的横向和纵向相对距离再判断此距离是否为位于菱形范围内的距离
  hitTest(px, py) {
    const centerX = this.x + this.width / 2;
    const centerY = this.y + this.height / 2;

    const dx = Math.abs(px - centerX);
    const dy = Math.abs(py - centerY);

    return (
      dx / (this.width / 2) + dy / (this.height / 2) <= 1
    );
  }
}


class Connection {//这个类表示 连接线
  //保存的不是连接线的起点位置和终点位置，保存的是节点id+锚点名称，节点拖动后，锚点会随着节点移动，可以重新计算并画出连接线
  constructor(sourceNodeId, sourceAnchor, targetNodeId, targetAnchor) {
    this.sourceNodeId = sourceNodeId;//起点节点id
    this.sourceAnchor = sourceAnchor;//起点锚点名
    this.targetNodeId = targetNodeId;//终点节点id
    this.targetAnchor = targetAnchor;//终点锚点名
  }

  getPathPoints(manager) {//根据当前节点位置，动态算出绘制曲线所需要的起点，两个控制点，终点，来绘制贝塞尔曲线
    const sourceNode = manager.getNodeById(this.sourceNodeId);//获取起点节点对象
    const targetNode = manager.getNodeById(this.targetNodeId);//获取终点节点对象

    if (!sourceNode || !targetNode) return null;

    const sourcePoint = sourceNode.getAnchors()[this.sourceAnchor];//获取起点节点的四个锚点
    const targetPoint = targetNode.getAnchors()[this.targetAnchor];//获取终点节点的四个锚点

    if (!sourcePoint || !targetPoint) return null;

    const dx = targetPoint.x - sourcePoint.x;//起点到终点的水平距离
    const controlOffset = Math.max(40, Math.abs(dx) * 0.5);//控制点偏移量，采用绝对值abs和max来保证距离近时曲线也不会太僵硬，距离远时曲线会更自然

    let cp1x = sourcePoint.x;
    let cp1y = sourcePoint.y;
    let cp2x = targetPoint.x;
    let cp2y = targetPoint.y;

    if (this.sourceAnchor === "right") cp1x += controlOffset;//从右侧出发，控制点右移
    if (this.sourceAnchor === "left") cp1x -= controlOffset;//从左侧出发，控制点左移
    if (this.sourceAnchor === "bottom") cp1y += controlOffset;
    if (this.sourceAnchor === "top") cp1y -= controlOffset;

    if (this.targetAnchor === "right") cp2x += controlOffset;//从右侧出发，控制点右移
    if (this.targetAnchor === "left") cp2x -= controlOffset;//从左侧出发，控制点左移
    if (this.targetAnchor === "bottom") cp2y += controlOffset;
    if (this.targetAnchor === "top") cp2y -= controlOffset;

    return {//返回动态算出的绘制曲线需要的点
      sourcePoint,
      targetPoint,
      cp1x,
      cp1y,
      cp2x,
      cp2y,
    };
  }

  hitTest(px, py, manager) {//判断鼠标是否点中连接线，连接线不像节点一样好选择，采用了 采样近似法 来判断是否选中
    //采样近似法，沿着贝塞尔曲线选取很多个点，判断鼠标是否离这些点足够近
    const points = this.getPathPoints(manager);
    if (!points) return false;

    const { sourcePoint, targetPoint, cp1x, cp1y, cp2x, cp2y } = points;

    const sampleCount = 30;//将曲线分为30段采样
    const hitRadius = 8;//命中半径为8像素

    for (let i = 0; i <= sampleCount; i++) {
      const t = i / sampleCount;//t 为贝塞尔参数，范围0~1
      const x =
        Math.pow(1 - t, 3) * sourcePoint.x +
        3 * Math.pow(1 - t, 2) * t * cp1x +
        3 * (1 - t) * t * t * cp2x +
        Math.pow(t, 3) * targetPoint.x;//三次贝塞尔曲线公式

      const y =
        Math.pow(1 - t, 3) * sourcePoint.y +
        3 * Math.pow(1 - t, 2) * t * cp1y +
        3 * (1 - t) * t * t * cp2y +
        Math.pow(t, 3) * targetPoint.y;

      //圆形距离判断
      const dx = px - x;
      const dy = py - y;
      
      //只要鼠标距离某个采样点很近，就认为点中了曲线
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        return true;
      }
    }

    return false;
  }

  render(ctx, manager) {//在画布上画出这条线
    const points = this.getPathPoints(manager);
    if (!points) return;

    const { sourcePoint, targetPoint, cp1x, cp1y, cp2x, cp2y } = points;

    ctx.save();
    //若这条线被选中，则设置为红色，3像素
    //否则为默认状态，灰色，2像素
    ctx.strokeStyle = manager.selectedConnection === this ? "#E74C3C" : "#34495E";
    ctx.lineWidth = manager.selectedConnection === this ? 3 : 2;
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.moveTo(sourcePoint.x, sourcePoint.y);//起点
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, targetPoint.x, targetPoint.y);//画三次贝塞尔曲线
    //                控制点1      控制点2     终点
    ctx.stroke();

    ctx.restore();
  }
}



class CanvasManager {/* 整个画布编辑器的总控制器 */
  /* 
    负责的功能有：
      管理节点数组
      管理连线数组
      管理选中状态
      管理拖拽状态
      管理连线状态
      处理鼠标事件
      处理输入框事件
      负责整体渲染
      负责历史记录
  */
  constructor(canvas, wrapper, textInput, colorInput, toolItems) {//构造函数这里接收的不是数据，而是DOM元素引用
    //        画布DOM 画布外层容器DOM 右侧文字输入框DOM 右侧颜色输入框DOM 左侧工具按钮集合
    this.canvas = canvas;
    this.wrapper = wrapper;
    this.ctx = canvas.getContext("2d");/* 获取canvas的2d绘图上下文，后面的所有画图操作都依赖于ctx，ctx可以理解为画笔控制器，拿到ctx后才可以画线等操作 */

    // 右侧属性面板输入框中接收文本信息跟颜色信息保存到对象中
    this.textInput = textInput;
    this.colorInput = colorInput;
    this.toolItems = toolItems;

    this.nodes = [];/* 保存所有节点对象的数组 */
    this.selectedNode = null;/* 当前选中的节点 */
    this.selectedConnection = null;/* 当前选中的连接线 */
    this.nextId = 1;/* 生成节点编号，每新建一个节点，就给一个唯一的编号 */

    // 拖拽状态和拖拽的偏移量
    this.isDragging = false;//当前是否在拖拽节点
    this.dragOffsetX = 0;//鼠标按下时，鼠标位置相对于节点左上角坐标的偏移量
    this.dragOffsetY = 0;

    //连接状态
    this.isConnecting = false;//是否正在连线
    this.connectionStart = null;//其实锚点位置
    this.tempMousePos = { x: 0, y: 0 };//临时鼠标位置

    this.connections = [];//所有连线
    this.hoverTargetAnchor = null;//当前鼠标悬停的目标锚点

    // 当前左侧所选中的创建工具类型
    this.currentTool = null;

    //历史管理相关
    this.undoStack = [];
    this.redoStack = [];
    this.isRestoringHistory = false;

    //初始化调用，三句话完成初始化
    this.resizeCanvas();/* 页面加载时候，就让canvas尺寸和容器匹配 */
    this.bindEvents();//监视画布鼠标的动作，绑定各种事件
    window.addEventListener("resize", () => this.resizeCanvas());/* 监视浏览器大小变化，canvas跟着浏览器窗口大小变化也要进行适配 */
  }

  addNode(node) {/* 将一个新节点放入节点数组，然后立刻重新绘制，数据变了，就重绘 */
    this.nodes.push(node);
    this.render();
  }

  createNodeByType(type, centerX, centerY) {//根据类型创建节点
    let node = null;

    if (type === "start") {
      node = new StartNode(
        this.nextId++,
        //创建节点的中心位于鼠标点击的位置
        centerX - 70,
        centerY - 35
      );
    } else if (type === "process") {
      node = new ProcessNode(
        this.nextId++,
        //创建节点的中心位于鼠标点击的位置
        centerX - 70,
        centerY - 35
      );
    } else if (type === "decision") {
      node = new DecisionNode(
        this.nextId++,
        //创建节点的中心位于鼠标点击的位置
        centerX - 75,
        centerY - 45
      );
    }

    if (node) {//将创建的节点加到数组里
      this.addNode(node);
      this.setSelectedNode(node);//并立即设为选中状态
    }
  }

  getNodeById(id) {//
    return this.nodes.find((node) => node.id === id) || null;//|| null表示找不到的时候统一返回null
  }


  exportJSON() {//把当前对象导出为普通对象，不会直接返回字符串，而是返回对象
    return {
      nodes: this.nodes.map((node) => ({//节点使用map转换，map()是数组方法，作用是：把数组中每个元素映射成一个新元素，最后返回新数组
        id: node.id,
        type: node.type,
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
        color: node.color,
        text: node.text,
      })),
      edges: this.connections.map((connection) => ({
        sourceNodeId: connection.sourceNodeId,
        sourceAnchor: connection.sourceAnchor,
        targetNodeId: connection.targetNodeId,
        targetAnchor: connection.targetAnchor,
      })),
    };
  }


  importJSON(data) {//从json数据恢复整个流程图
    if (!data || !Array.isArray(data.nodes) || !Array.isArray(data.edges)) {
      alert("JSON 数据格式不正确");
      return;
    }

    //清空旧状态，将旧流程图全部清空
    this.nodes = [];
    this.connections = [];
    this.selectedNode = null;
    this.isDragging = false;
    this.isConnecting = false;
    this.connectionStart = null;
    this.hoverTargetAnchor = null;
    this.clearCurrentTool();
    this.selectedConnection = null;

    for (const nodeData of data.nodes) {//for...in遍历键名 下标，for...of遍历值
      const node = this.createNodeFromData(nodeData);
      if (node) {
        this.nodes.push(node);
      }
    }

    for (const edgeData of data.edges) {
      const connection = new Connection(//恢复连线，直接new
        edgeData.sourceNodeId,
        edgeData.sourceAnchor,
        edgeData.targetNodeId,
        edgeData.targetAnchor
      );
      this.connections.push(connection);
    }

    //重新计算nextId
    const maxId = this.nodes.reduce((max, node) => Math.max(max, node.id), 0);
    this.nextId = maxId + 1;

    this.updatePropertyPanel();
    this.render();
    this.saveHistory();
  }

  createNodeFromData(nodeData) {//根据json里的type恢复正确子类实例
    const { id, type, x, y, width, height, color, text } = nodeData;

    //必须恢复成对应的对象，才能有对应的类的方法，所以不能只是单一的恢复成普通对象，而是要new一个对应的对象
    if (type === "start") {
      return new StartNode(id, x, y, width, height, color, text);
    }

    if (type === "process") {
      return new ProcessNode(id, x, y, width, height, color, text);
    }

    if (type === "decision") {
      return new DecisionNode(id, x, y, width, height, color, text);
    }

    return null;
  }


  validateFlow() {//检查是否存在孤立节点
    const indegreeMap = {};
    const outdegreeMap = {};

    //初始化每个节点的入度出度
    for (const node of this.nodes) {
      indegreeMap[node.id] = 0;
      outdegreeMap[node.id] = 0;
    }

    //遍历连线统计每个节点出去多少条进去多少条
    for (const connection of this.connections) {
      if (outdegreeMap[connection.sourceNodeId] !== undefined) {
        outdegreeMap[connection.sourceNodeId]++;
      }

      if (indegreeMap[connection.targetNodeId] !== undefined) {
        indegreeMap[connection.targetNodeId]++;
      }
    }

    //筛选 不是开始节点 入度为0 出度为0 的节点
    const isolatedNodes = this.nodes.filter((node) => {
      if (node.type === "start") return false;

      return (
        indegreeMap[node.id] === 0 &&
        outdegreeMap[node.id] === 0
      );
    });

    if (isolatedNodes.length === 0) {
      alert("流程校验通过：未发现孤立节点。");
      console.log("流程校验通过：未发现孤立节点。");
      return;
    }

    const detailText = isolatedNodes
      .map((node) => `ID=${node.id}, 类型=${node.type}, 文字=${node.text}`)
      .join("\n");

    alert(`发现孤立节点：\n${detailText}`);
    console.log("发现孤立节点：", isolatedNodes);
  }


  exportPNG() {//导出为png图片
    const exportCanvas = document.createElement("canvas");//DOM API，用于动态创建html元素
    const exportCtx = exportCanvas.getContext("2d");

    //新建一个临时canvas，不是直接用原canvas，是因为要先铺白底
    exportCanvas.width = this.canvas.width;
    exportCanvas.height = this.canvas.height;

    // 先铺一层白底，避免导出透明背景
    exportCtx.fillStyle = "#ffffff";
    exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    // 再把当前画布内容复制过去，把当前可见画布整体复制到导出画布
    exportCtx.drawImage(this.canvas, 0, 0);

    //把图像转成Base64数据URL
    const dataURL = exportCanvas.toDataURL("image/png");

    //创建一个下载链接并模拟点击，浏览器就会下载图片
    const a = document.createElement("a");
    a.href = dataURL;
    a.download = "flowlite.png";
    a.click();
  }

  deleteSelectedElement() {//删除当前选中的节点或者连线
    if (this.selectedNode) {//删除节点
      const nodeId = this.selectedNode.id;

      //保留所有id不等于当前节点id的节点
      this.nodes = this.nodes.filter((node) => node.id !== nodeId);
      //删除所有与该节点相连的连线
      this.connections = this.connections.filter(
        (connection) =>
          connection.sourceNodeId !== nodeId &&
          connection.targetNodeId !== nodeId
      );

      this.clearSelection();
      this.render();
      this.saveHistory();
      return;
    }

    if (this.selectedConnection) {//删除连接线部分
      this.connections = this.connections.filter(
        (connection) => connection !== this.selectedConnection
      );

      this.clearSelection();
      this.render();
      this.saveHistory();
    }
  }

  getSnapshot() {//把当前状态转成json字符串作为快照，进行历史记录
    return JSON.stringify(this.exportJSON());
  }


  saveHistory() {//把当前状态存入撤销栈
    if (this.isRestoringHistory) return;//防止恢复历史时又触发保存历史事件，造成的死循环或脏记录

    //获取当前快照和上一个快照
    const snapshot = this.getSnapshot();
    const lastSnapshot = this.undoStack[this.undoStack.length - 1];

    //如果完全一样，则不保存，避免重复记录
    if (snapshot === lastSnapshot) return;

    this.undoStack.push(snapshot);//当前状态压入撤销栈
    this.redoStack = [];//因为有了新的分支操作，所以需要重做栈清空

    if (this.undoStack.length > 100) {
      this.undoStack.shift();
    }
  }

  restoreFromSnapshot(snapshot) {//根据快照恢复状态
    this.isRestoringHistory = true;//先设立哨兵，表示正在恢复历史

    try {//使用了try finally，无论是否异常，这段都一定执行，即使中间报错，最后也会把标记恢复
      const data = JSON.parse(snapshot);
      this.importJSON(data);
    } finally {
      this.isRestoringHistory = false;
    }
  }

  undo() {
    if (this.undoStack.length <= 1) {//最少要保留一个当前初始状态，否则再撤销的时候就没有东西可以回退了
      alert("没有可撤销的操作了。");
      return;
    }

    const currentSnapshot = this.undoStack.pop();
    this.redoStack.push(currentSnapshot);

    const previousSnapshot = this.undoStack[this.undoStack.length - 1];
    this.restoreFromSnapshot(previousSnapshot);
  }

  redo() {
    if (this.redoStack.length === 0) {
      alert("没有可重做的操作了。");
      return;
    }

    const snapshot = this.redoStack.pop();
    this.undoStack.push(snapshot);

    this.restoreFromSnapshot(snapshot);
  }









  bindEvents() {//整个交互系统的总入口之一
    // 监听画布鼠标事件
    this.canvas.addEventListener("mousedown", (e) => this.handleMouseDown(e));//鼠标按下时，调用handleMouseDown
    //addEventListener 是 DOM API，
    //第一个参数 "mousedown" 是事件类型
    //第二个参数是回调函数
    //这里用箭头函数把浏览器传来的事件对 e交给handleMouseDown(e)
    this.canvas.addEventListener("mousemove", (e) => this.handleMouseMove(e));
    // mouseup 绑定在 window 上更稳妥，因为如果鼠标移动到了页面之外，绑定在win上仍可以检测到，若绑定到canvas则可能收不到mouseUp
    window.addEventListener("mouseup", () => this.handleMouseUp());

    // 监听右侧属性输入框事件，建立了右侧属性框到节点的传递关系
    this.textInput.addEventListener("input", (e) => {//input事件表示内容每变化一次就触发
      if (!this.selectedNode) return;//没有选中，则不处理
      this.selectedNode.text = e.target.value;//将输入框中的内容同步给节点的文字信息
      //e是事件对象
      //e.target是触发事件的 DOM 元素
      //value是输入框内容
      this.render();//发生改变，重新绘制
    });

    this.textInput.addEventListener("change", () => {
      if (!this.selectedNode) return;
      this.saveHistory();
    });

    // 监听右侧颜色事件，与输入框事件同理
    this.colorInput.addEventListener("input", (e) => {
      if (!this.selectedNode) return;
      this.selectedNode.color = e.target.value;
      this.render();
    });

    this.colorInput.addEventListener("change", () => {
      if (!this.selectedNode) return;
      this.saveHistory();
    });

    for (const item of this.toolItems) {
      item.addEventListener("click", () => {
        const nodeType = item.dataset.nodeType;//item.dataset.nodeType会读取html里的属性data-node-type="start"，所以点击不同的按钮可以创建不同的节点
        //这里的dataset是 DOM API，用于读取自定义属性data-*
        this.setCurrentTool(nodeType);//并将节点类型记录到currentTool中
      });
    }

    window.addEventListener("keydown", (e) => {//键盘删除监听
      const tag = document.activeElement?.tagName;
      //document.activeElement：当前聚焦元素
      //?.：可选链运算符
      //意思是：如果 activeElement 存在，就取它的 tagName；不存在时不会报错，而是返回 undefined
      if (tag === "INPUT" || tag === "TEXTAREA") return;//如果当前正在输入框里打字，就不要把 Backspace 当删除节点，否则会影响正常输入体验

      if (e.key === "Delete" || e.key === "Backspace") {
        this.deleteSelectedElement();
      }
    });
  }

  updatePropertyPanel() {//让右侧属性面板和当前选中节点同步
    if (!this.selectedNode) {//若没有选中的节点，则右侧属性面板为初始化状态
      this.textInput.value = "";
      this.colorInput.value = "#4A90E2";
      return;
    }
    
    //若存在被选中节点，则将右侧属性面板输入框与被选中节点的属性同步，建立了节点到右侧属性框的连接关系
    this.textInput.value = this.selectedNode.text;
    this.colorInput.value = this.selectedNode.color;
  }

  setCurrentTool(toolType) {//控制左侧工具按钮高亮状态，并记录当前选择的创建工具
    this.currentTool = toolType;//记录当前选中的工具

    for (const item of this.toolItems) {
      item.classList.remove("active");
      if (item.dataset.nodeType === toolType) {
        item.classList.add("active");//将对应工具按钮高亮，被选中
      }
    }
  }

  clearCurrentTool() {
    this.currentTool = null;
    for (const item of this.toolItems) {
      item.classList.remove("active");
    }
  }

  resizeCanvas() {//对坐标进行转换，将页面坐标系转换为canvas内的坐标系
    const rect = this.wrapper.getBoundingClientRect();/* 获取外层容器在页面上的实际显示尺寸 */
    const dpr = window.devicePixelRatio || 1;/* 针对不是一倍像素的高分辨率屏幕进行特殊处理 */

    /* 显示上仍然是rect.width * rect.height，但内部实际像素为扩大到dpr倍，使得图形更清晰 */
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + "px";
    this.canvas.style.height = rect.height + "px";

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);/* 将坐标系缩放到和设备像素匹配，后续操作仍可以使用逻辑坐标画图，而不用每次都乘以dpr */

    this.render();/* 画布大小变化会导致画的内容消失，所以需要重新绘制 */
  }

  getMousePos(event) {//将页面鼠标坐标转换为canvas内部坐标
    const rect = this.canvas.getBoundingClientRect();

    return {//event.clientX为鼠标相对于浏览器窗口的位置，rect.left为canvas在浏览器页面的位置，两者相减即为鼠标相对于canvas的位置
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  findNodeAt(x, y) {//命中检测
    // 倒序遍历，后添加的节点优先被选中，类似于后添加的节点在先添加的节点的上方
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      if (this.nodes[i].hitTest(x, y)) {
        return this.nodes[i];
      }
    }
    return null;
  }

  findConnectionAt(x, y) {//命中检测，遍历连线并调用每条线自己的hitTest()
    for (let i = this.connections.length - 1; i >= 0; i--) {
      if (this.connections[i].hitTest(x, y, this)) {
        return this.connections[i];
      }
    }
    return null;
  }

  //检测全部节点的锚点
  findAnchorAt(x, y, checkAllNodes = false) {//命中检测
    if (checkAllNodes) {//若checkAllNodes = true表示所有节点的锚点都需要参与检测，因为在拖动连线的过程中，鼠标可能移到别的任意节点上
      for (let i = this.nodes.length - 1; i >= 0; i--) {
        const anchorInfo = this.nodes[i].getAnchorAt(x, y);
          if (anchorInfo) {
            return {
              node: this.nodes[i],
              name: anchorInfo.name,
              x: anchorInfo.x,
              y: anchorInfo.y,
               };
            }
        }
        return null;
    }

    if (!this.selectedNode) return null;

    const anchorInfo = this.selectedNode.getAnchorAt(x, y);
      if (!anchorInfo) return null;

    return {
      node: this.selectedNode,
      name: anchorInfo.name,
      x: anchorInfo.x,
      y: anchorInfo.y,
    };
  }

  setSelectedNode(node) {//负责维护谁被选中
    for (const n of this.nodes) {//将所有节点设为未选中，清除另一类对象的选中状态
      n.selected = false;
    }

    this.selectedConnection = null;
    this.selectedNode = node;//记录当前选中的节点，设置当前选中对象

    if (node) {//若有节点被选中，则置为true
      node.selected = true;
    }

    this.updatePropertyPanel();//更新右侧属性面板
    this.render();//有变化就重新绘制
  }

  setSelectedConnection(connection) {//负责维护谁被选中
    for (const n of this.nodes) {
      n.selected = false;
    }

    this.selectedNode = null;
    this.selectedConnection = connection;
    this.updatePropertyPanel();
    this.render();
  }

  clearSelection() {//负责维护谁被选中
    for (const node of this.nodes) {
      node.selected = false;
    }

    this.selectedNode = null;
    this.selectedConnection = null;
    this.updatePropertyPanel();
  }

  handleMouseDown(event) {//监听鼠标按下时候所要进行的操作
    const pos = this.getMousePos(event);//获取按下鼠标时在canvas的坐标
    const clickedNode = this.findNodeAt(pos.x, pos.y);//若鼠标此时点中了节点，则返回节点对象
    const clickedAnchor = this.findAnchorAt(pos.x, pos.y);//若鼠标此时点中了锚点
    const clickedConnection = this.findConnectionAt(pos.x, pos.y);//若鼠标此时点中了连线

    //如果当前已经选了工具，并且点击的是空白区域，那么创建新节点
    if (this.currentTool && !clickedNode) {//若当前已选择了工具，且点击位置不是已有节点，即点击了空白处，说明是在放置新节点，而不是在编辑已有节点
      this.createNodeByType(this.currentTool, pos.x, pos.y);//则在点击位置创建一个当前工具的节点
      this.clearCurrentTool();
      this.saveHistory();
      return;//创建完就退出
    }

    //若点中连线
    if (!clickedNode && clickedConnection) {
      this.setSelectedConnection(clickedConnection);//选中连线
      return;
    }

    if (clickedAnchor) {//若点中了锚点，进入连线模式
      this.isConnecting = true;
      this.connectionStart = clickedAnchor;//记录起始锚点
      this.tempMousePos = { x: clickedAnchor.x, y: clickedAnchor.y };//记录鼠标的临时位置
      return;
    }

    if (clickedNode) {//若点中了节点
      this.setSelectedNode(clickedNode);//先把点中的节点选中

      this.isDragging = true;//进入拖拽状态
      this.dragOffsetX = pos.x - clickedNode.x;//鼠标点击处位于节点的相对位置，因为要保持在移动中的时候节点与鼠标的相对位置不变，记录拖拽偏移量
      this.dragOffsetY = pos.y - clickedNode.y;
    } else {//没点中则返回空，取消选中
      this.clearSelection();
      this.render();
    }
  }

  handleMouseMove(event) {//监视鼠标移动时候的操作
    const pos = this.getMousePos(event);
    const hoverAnchor = this.isConnecting
      ? this.findAnchorAt(pos.x, pos.y, true)
      : this.findAnchorAt(pos.x, pos.y);
    const hoverNode = this.findNodeAt(pos.x, pos.y);

    if (this.currentTool) {
      this.canvas.style.cursor = "crosshair";
    } else if (hoverAnchor) {
      this.canvas.style.cursor = "pointer";
    } else {
      this.canvas.style.cursor = hoverNode ? "move" : "default";
    }
    /*
    如果鼠标在节点上，则显示为移动光标，否则为默认光标，如果鼠标移到锚点上时，显示手型
    这是 DOM 样式接口：
     "crosshair" 十字准星
      "pointer" 小手
      "move" 移动光标
      "default" 默认箭头
    用来提示当前可执行的操作
    */


    if (this.isConnecting) {//如果正在连线
      this.tempMousePos = { x: pos.x, y: pos.y };//更新终点临时位置

      const targetAnchor = this.findAnchorAt(pos.x, pos.y, true);//找当前是否悬停在可作为终点的锚点
      //                                                   true表示检测所有的节点

    //排除起点和终点是同一个锚点的特殊情况，只有目标锚点存在，并且不是自己原来的那个锚点，才记为有效目标
    if (
      targetAnchor &&
      !(
        targetAnchor.node.id === this.connectionStart.node.id &&
        targetAnchor.name === this.connectionStart.name
      )
    ) {
      this.hoverTargetAnchor = targetAnchor;
    } else {
      this.hoverTargetAnchor = null;
    }

    //连线模式下只需要画临时连线，即虚线，不继续进入拖拽逻辑
    this.render();
    return;
    }
  
    if (!this.isDragging || !this.selectedNode) return;//当前不在拖拽状态，或者没有选中，则什么都不做

    const rect = this.wrapper.getBoundingClientRect();

    //先计算节点“准备移动到”的新位置
    let newX = pos.x - this.dragOffsetX;
    let newY = pos.y - this.dragOffsetY;

    //限制不能拖出左边和上边
    if (newX < 0) newX = 0;
    if (newY < 0) newY = 0;

    //限制不能拖出右边和下边
    if (newX > rect.width - this.selectedNode.width) {
      newX = rect.width - this.selectedNode.width;
    }

    if (newY > rect.height - this.selectedNode.height) {
      newY = rect.height - this.selectedNode.height;
    }

    //更新位置
    this.selectedNode.x = newX;
    this.selectedNode.y = newY;

    this.render();//发生改变，重新绘制
  }

  handleMouseUp() {//结束拖拽状态，或者结束连线状态
    const wasDragging = this.isDragging;//先保存旧状态，后面如果wasDragging = true，就说明刚才确实发生了拖拽，需要保存历史
    this.isDragging = false;//再清掉拖拽标记

    if (this.isConnecting) {
      if (this.connectionStart && this.hoverTargetAnchor) {//检查是否同时有起始锚点和有效目标锚点
        const newConnection = new Connection(//有起始锚点和有效目标锚点则说明连接有效，创建连线
          this.connectionStart.node.id,
          this.connectionStart.name,
          this.hoverTargetAnchor.node.id,
          this.hoverTargetAnchor.name
        );

        this.connections.push(newConnection);
        this.saveHistory();
      }

      //清空所有的临时连线状态
      this.isConnecting = false;
      this.connectionStart = null;
      this.hoverTargetAnchor = null;
      this.render();
    }

    if (wasDragging) {//wasDragging = true，说明刚才确实发生了拖拽，需要保存历史
      this.saveHistory();
    }
  }

  clear() {//清除指定矩形区域内容
    const rect = this.wrapper.getBoundingClientRect();
    this.ctx.clearRect(0, 0, rect.width, rect.height);
  }

  drawTempConnection() {//实现在连线拖动过程中，画一条临时的虚线，用的是直线，而不是贝塞尔曲线
    if (!this.isConnecting || !this.connectionStart) return;

    this.ctx.save();
    this.ctx.strokeStyle = "#2F80ED";
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([8, 6]);

    this.ctx.beginPath();
    this.ctx.moveTo(this.connectionStart.x, this.connectionStart.y);
    this.ctx.lineTo(this.tempMousePos.x, this.tempMousePos.y);
    this.ctx.stroke();

    this.ctx.restore();
  }

  render() {//最终总渲染函数
    this.clear();//先清空画布

    //画所有连线
    for (const connection of this.connections) {
      connection.render(this.ctx, this);
    }

    //画所有节点
    for (const node of this.nodes) {
      node.render(this.ctx);    
    }

    //画临时连接线
    this.drawTempConnection();
  }
}

const canvas = document.getElementById("flowCanvas");//document.getElementById()是 DOM API，按元素id获取页面元素
const wrapper = document.getElementById("canvasWrapper");
const textInput = document.getElementById("nodeText");
const colorInput = document.getElementById("nodeColor");
const toolItems = document.querySelectorAll(".tool-item");
const btnSave = document.getElementById("btnSave");
const btnOpen = document.getElementById("btnOpen");
const fileInput = document.getElementById("fileInput");
const btnValidate = document.getElementById("btnValidate");
const btnExport = document.getElementById("btnExport");
const btnUndo = document.getElementById("btnUndo");
const btnRedo = document.getElementById("btnRedo");

//创建总控制器，相当于正式启动编辑器
const manager = new CanvasManager(
  canvas,
  wrapper,
  textInput,
  colorInput,
  toolItems
);

//初始保存一次历史，因为撤销系统至少要有一个初始状态快照
manager.saveHistory();

//保存按钮的实现逻辑
btnSave.addEventListener("click", () => {
  const data = manager.exportJSON();
  const jsonString = JSON.stringify(data, null, 2);

  const blob = new Blob([jsonString], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  
  //创建下载链接
  const a = document.createElement("a");
  a.href = url;
  a.download = "flowlite.json";
  a.click();//点击下载

  URL.revokeObjectURL(url);//释放临时地址
});

btnOpen.addEventListener("click", () => {
  fileInput.value = "";
  fileInput.click();
});

fileInput.addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      manager.importJSON(data);
    } catch (error) {
      alert("读取 JSON 失败，请检查文件内容");
      console.error(error);
    }
  };

  reader.readAsText(file, "utf-8");
});

btnValidate.addEventListener("click", () => {
  manager.validateFlow();
});

btnExport.addEventListener("click", () => {
  manager.exportPNG();
});

btnUndo.addEventListener("click", () => {
  manager.undo();
});

btnRedo.addEventListener("click", () => {
  manager.redo();
});

// 初始测试节点
//manager.addNode(new StartNode(1, 80, 70, 140, 70, "#8E44AD", "开始"));
//manager.addNode(new ProcessNode(2, 300, 180, 140, 70, "#4A90E2", "处理"));
//manager.addNode(new DecisionNode(3, 520, 280, 150, 90, "#E67E22", "判断"));
//manager.nextId = 4;