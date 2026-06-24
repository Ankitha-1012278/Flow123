package com.flowtrack.service;

import com.flowtrack.model.Task;
import com.flowtrack.model.User;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.time.format.DateTimeFormatter;

@Service
@org.springframework.scheduling.annotation.Async
public class TaskEmailService {

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Autowired
    private com.flowtrack.repository.UserRepository userRepository;

    private void sendEmail(String to, String subject, String body) {
        System.out.println("DEBUG: Attempting to send email to: " + to);
        if (to == null || to.trim().isEmpty()) {
            System.out.println("DEBUG: Recipient email is empty, skipping email.");
            return;
        }
        if (mailSender == null) {
            System.err.println("MailSender is not configured. Cannot send email to: " + to);
            return;
        }
        java.util.concurrent.CompletableFuture.runAsync(() -> {
            try {
                SimpleMailMessage message = new SimpleMailMessage();
                message.setTo(to);
                message.setSubject(subject);
                message.setText(body);
                message.setFrom("System Notification <noreply@flowtrack.com>");
                mailSender.send(message);
                System.out.println("DEBUG: Successfully sent email to: " + to);
            } catch (Exception e) {
                System.err.println("Failed to send email to " + to + ": " + e.getMessage());
                e.printStackTrace();
            }
        });
    }

    private String getTaskKey(Task task) {
        if (task.getProject() == null || task.getProject().getName() == null) return "FT-" + task.getId();
        String clean = task.getProject().getName().trim();
        if (clean.isEmpty()) return "FT-" + task.getId();

        String[] words = clean.split("[\\s\\-_]+");
        String prefix;
        if (words.length >= 2) {
            StringBuilder sb = new StringBuilder();
            for (String w : words) {
                if (!w.isEmpty()) sb.append(Character.toUpperCase(w.charAt(0)));
            }
            prefix = sb.length() > 3 ? sb.substring(0, 3) : sb.toString();
        } else if (clean.length() >= 2) {
            prefix = clean.substring(0, 2).toUpperCase();
        } else {
            prefix = clean.toUpperCase();
        }
        
        Long seq = task.getProjectSequence() != null ? task.getProjectSequence() : task.getId();
        return prefix + "-" + seq;
    }

    public void sendPendingReviewEmail(Task task) {
        System.out.println("DEBUG: sendPendingReviewEmail called for task " + task.getId());
        if (task.getProject() == null) {
            System.out.println("DEBUG: Task project is null. Skipping email.");
            return;
        }
        
        User creator = task.getReporter();
        String taskKey = getTaskKey(task);
        
        String subject = String.format("Task Approval Required - %s - %s", 
            task.getProject().getName(), taskKey);
            
        String creatorName = creator != null ? creator.getName() : "Unknown User";
        String date = task.getCreatedAt() != null ? 
            task.getCreatedAt().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")) : "N/A";

        java.util.List<User> pms = userRepository.findByRoleIn(java.util.Arrays.asList(com.flowtrack.model.Role.MANAGER, com.flowtrack.model.Role.ADMIN));
        for (User pm : pms) {
            if (pm.getEmail() == null || pm.getEmail().isEmpty()) continue;
            
            String body = String.format("""
                Hello %s,
                
                A new task has been submitted for your review.
                
                Project Name: %s
                Task ID: %s
                Task Title: %s
                Created By: %s
                Submission Date: %s
                
                Please review the task and take one of the following actions:
                * Approve
                * Reject
                * Request Clarification
                * Convert Work Item Type
                
                Regards,
                System Notification
                """, 
                pm.getName(), task.getProject().getName(), taskKey, 
                task.getTitle(), creatorName, date);
                
            sendEmail(pm.getEmail(), subject, body);
        }
    }

    public void sendTaskApprovedEmail(Task task) {
        if (task.getReporter() == null) return;
        
        User creator = task.getReporter();
        String taskKey = getTaskKey(task);
        String subject = "Task Approved - " + taskKey;
        String body = String.format("""
            Hello %s,
            
            Your task '%s: %s' has been approved and is available for assignment.
            
            Regards,
            System Notification
            """, creator.getName(), taskKey, task.getTitle());
            
        sendEmail(creator.getEmail(), subject, body);
    }

    public void sendTaskRejectedEmail(Task task, String reason) {
        if (task.getReporter() == null) return;
        
        User creator = task.getReporter();
        String taskKey = getTaskKey(task);
        String subject = "Task Rejected - " + taskKey;
        String body = String.format("""
            Hello %s,
            
            Your task '%s: %s' has been rejected.
            
            Rejection Reason/Comments:
            %s
            
            Regards,
            System Notification
            """, creator.getName(), taskKey, task.getTitle(), reason);
            
        sendEmail(creator.getEmail(), subject, body);
    }

    public void sendClarificationEmail(Task task, String comments) {
        if (task.getReporter() == null) return;
        
        User creator = task.getReporter();
        String taskKey = getTaskKey(task);
        String subject = "Task Clarification Required - " + taskKey;
        String body = String.format("""
            Hello %s,
            
            Clarification is required for your task '%s: %s'.
            
            PM Comments:
            %s
            
            Please update the task accordingly.
            
            Regards,
            System Notification
            """, creator.getName(), taskKey, task.getTitle(), comments);
            
        sendEmail(creator.getEmail(), subject, body);
    }
}
