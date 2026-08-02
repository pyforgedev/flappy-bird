var cvs = document.getElementById("canvas");
var ctx = cvs.getContext("2d");

// load images

var bird = new Image();
var bg = new Image();
var fg = new Image();
var pipeNorth = new Image();
var pipeSouth = new Image();

bird.src = "images/bird.png";
bg.src = "images/bg.png";
fg.src = "images/fg.png";
pipeNorth.src = "images/pipeNorth.png";
pipeSouth.src = "images/pipeSouth.png";

// some variables

var gap = 85;
var constant;

var bX = 10;
var bY = 150;

var gravity = 1.5;
var speed = 60;
var lastTime = null;

var score = 0;
var gameOver = false;
var loopPending = false;

// audio files

var fly = new Audio();
var scor = new Audio();

fly.src = "sounds/fly.mp3";
scor.src = "sounds/score.mp3";

// on key down

document.addEventListener("keydown", moveUp);

function moveUp(e){
    if(e.repeat) return;
    if(gameOver){ restart(); return; }
    bY -= 25;
    fly.currentTime = 0;
    fly.play();
}

// pipe coordinates

var pipe = [];

pipe[0] = {
    x : cvs.width,
    y : 0
};

function endGame(){
    gameOver = true;
}

function restart(){
    pipe = [];
    pipe[0] = { x : cvs.width, y : 0 };
    bY = 150;
    score = 0;
    gameOver = false;
    lastTime = null;
    if(!loopPending){
        draw();
    }
}

// draw

function draw(time){
    time = time || 0;
    var dt = 0;
    if(lastTime !== null){
        dt = Math.min((time - lastTime) / 1000, 0.05);
    }
    lastTime = time;
    loopPending = false;

    ctx.drawImage(bg,0,0);

    for(var i = 0; i < pipe.length; i++){

        constant = pipeNorth.height + gap;
        ctx.drawImage(pipeNorth,pipe[i].x,pipe[i].y);
        ctx.drawImage(pipeSouth,pipe[i].x,pipe[i].y + constant);

        if(gameOver) continue;

        pipe[i].x -= speed * dt;

        if(pipe[i].x <= cvs.width - 163 && !pipe[i].spawned){
            pipe[i].spawned = true;
            pipe.push({
                x : cvs.width,
                y : Math.floor(Math.random()*pipeNorth.height) - pipeNorth.height
            });
        }

        if(!pipe[i].scored && pipe[i].x + pipeNorth.width < bX){
            pipe[i].scored = true;
            score++;
            scor.play();
        }

        if(pipe[i].x + pipeNorth.width < 0){
            pipe.splice(i,1);
            i--;
            continue;
        }

        if(bX + bird.width >= pipe[i].x && bX <= pipe[i].x + pipeNorth.width &&
           (bY <= pipe[i].y + pipeNorth.height || bY + bird.height >= pipe[i].y + constant)){
            endGame();
        }
    }

    ctx.drawImage(fg,0,cvs.height - fg.height);

    ctx.drawImage(bird,bX,bY);

    if(gameOver){
        if(bY + bird.height < cvs.height - fg.height){
            bY += gravity * 60 * dt;
            loopPending = true;
            requestAnimationFrame(draw);
        }
        ctx.fillStyle = "#000";
        ctx.font = "20px Verdana";
        ctx.fillText("Game Over",(cvs.width - ctx.measureText("Game Over").width)/2,200);
        ctx.fillText("Press any key to restart",(cvs.width - ctx.measureText("Press any key to restart").width)/2,230);
        return;
    }

    bY += gravity * 60 * dt;

    if(bY < 0) bY = 0;

    if(bY + bird.height >= cvs.height - fg.height){
        endGame();
    }

    ctx.fillStyle = "#000";
    ctx.font = "20px Verdana";
    ctx.fillText("Score : "+score,10,cvs.height-20);

    loopPending = true;
    requestAnimationFrame(draw);
}

draw();
